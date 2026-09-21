package com.prosumer.market.service;

import com.prosumer.market.client.SettlementServiceClient;
import com.prosumer.market.dto.MatchResult;
import com.prosumer.market.entity.EnergyListing;
import com.prosumer.market.entity.EnergyOrder;
import com.prosumer.market.entity.EnergyTransaction;
import com.prosumer.market.repository.EnergyListingRepository;
import com.prosumer.market.repository.EnergyOrderRepository;
import com.prosumer.market.repository.EnergyTransactionRepository;
import jakarta.persistence.OptimisticLockException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Core matching algorithm.
 *
 * Design: Multi-listing FIFO fill — a single order walks through matchable
 * listings (ordered by createdAt ASC) until fully filled or no more candidates.
 *
 * Concurrency: Optimistic locking via @Version on EnergyListing.
 * On OptimisticLockException, retries up to MAX_RETRIES times.
 */
@Service
public class MatchingService {

    private static final Logger log = LoggerFactory.getLogger(MatchingService.class);
    private static final int MAX_RETRIES = 3;

    private final EnergyOrderRepository orderRepo;
    private final EnergyListingRepository listingRepo;
    private final EnergyTransactionRepository txRepo;
    private final SettlementServiceClient settlementClient;

    public MatchingService(EnergyOrderRepository orderRepo,
                           EnergyListingRepository listingRepo,
                           EnergyTransactionRepository txRepo,
                           SettlementServiceClient settlementClient) {
        this.orderRepo = orderRepo;
        this.listingRepo = listingRepo;
        this.txRepo = txRepo;
        this.settlementClient = settlementClient;
    }

    public MatchResult matchOrder(UUID orderId) {
        for (int attempt = 1; attempt <= MAX_RETRIES; attempt++) {
            try {
                return doMatch(orderId);
            } catch (OptimisticLockException e) {
                log.warn("Optimistic lock conflict on match attempt {} for order {}", attempt, orderId);
                if (attempt == MAX_RETRIES) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Match conflict — please retry. Another concurrent match modified the same listing.");
                }
                try { Thread.sleep(100L * attempt); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
            }
        }
        throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Match failed after retries");
    }

    @Transactional
    protected MatchResult doMatch(UUID orderId) {
        EnergyOrder order = orderRepo.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        if (order.getStatus() == EnergyOrder.Status.MATCHED
                || order.getStatus() == EnergyOrder.Status.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Order is " + order.getStatus() + " and cannot be matched");
        }

        List<EnergyListing> candidates = listingRepo.findMatchableListings(order.getMaximumPricePerKwh());
        List<MatchResult.MatchEntry> entries = new ArrayList<>();

        for (EnergyListing listing : candidates) {
            if (order.getRemainingEnergyKwh().compareTo(BigDecimal.ZERO) == 0) break;
            // Skip own listings (buyer == seller check)
            if (listing.getSellerId().equals(order.getBuyerId())) continue;

            BigDecimal matchedKwh = listing.getAvailableAmountKwh()
                    .min(order.getRemainingEnergyKwh());

            // Update listing
            listing.setAvailableAmountKwh(listing.getAvailableAmountKwh().subtract(matchedKwh));
            listing.recalculateStatus();
            listingRepo.save(listing); // @Version check happens here

            // Update order
            order.setRemainingEnergyKwh(order.getRemainingEnergyKwh().subtract(matchedKwh));

            // Create transaction record
            EnergyTransaction tx = new EnergyTransaction();
            tx.setOrderId(orderId);
            tx.setListingId(listing.getId());
            tx.setBuyerId(order.getBuyerId());
            tx.setSellerId(listing.getSellerId());
            tx.setEnergyKwh(matchedKwh);
            tx.setPricePerKwh(listing.getPricePerKwh());
            tx = txRepo.save(tx);

            // Notify Settlement Service synchronously
            var settlementReq = new SettlementServiceClient.SettlementRequest(
                    tx.getId(), tx.getBuyerId(), tx.getSellerId(),
                    tx.getEnergyKwh(), tx.getPricePerKwh(), tx.getTotalAmount());
            UUID settlementId = settlementClient.settle(settlementReq);
            if (settlementId == null) {
                tx.setSettlementStatus(EnergyTransaction.SettlementStatus.FAILED);
                txRepo.save(tx);
                log.error("Settlement failed for transaction {}", tx.getId());
            } else {
                tx.setSettlementStatus(EnergyTransaction.SettlementStatus.COMPLETED);
                txRepo.save(tx);
            }

            entries.add(new MatchResult.MatchEntry(
                    tx.getId(), tx.getBuyerId(), tx.getSellerId(),
                    tx.getEnergyKwh(), tx.getPricePerKwh(), tx.getTotalAmount()));
        }

        // Final order status
        order.recalculateStatus();
        orderRepo.save(order);

        String matchingStatus = switch (order.getStatus()) {
            case MATCHED -> "FULLY_MATCHED";
            case PARTIALLY_MATCHED -> "PARTIALLY_MATCHED";
            default -> "NO_MATCH";
        };

        return new MatchResult(orderId, matchingStatus, entries);
    }
}
