package com.prosumer.market.service;

import com.prosumer.market.client.ProsumerServiceClient;
import com.prosumer.market.dto.ListingRequest;
import com.prosumer.market.dto.OrderRequest;
import com.prosumer.market.entity.EnergyListing;
import com.prosumer.market.entity.EnergyOrder;
import com.prosumer.market.repository.EnergyListingRepository;
import com.prosumer.market.repository.EnergyOrderRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
public class MarketService {

    private final EnergyListingRepository listingRepo;
    private final EnergyOrderRepository orderRepo;
    private final ProsumerServiceClient prosumerClient;

    public MarketService(EnergyListingRepository listingRepo,
                         EnergyOrderRepository orderRepo,
                         ProsumerServiceClient prosumerClient) {
        this.listingRepo = listingRepo;
        this.orderRepo = orderRepo;
        this.prosumerClient = prosumerClient;
    }

    // ── Listings ─────────────────────────────────────────────────────────────

    @Transactional
    public EnergyListing createListing(UUID sellerId, UUID sellerProfileId, ListingRequest req) {
        // Validate surplus (fail-open if Prosumer Service is unreachable)
        if (sellerProfileId != null) {
            BigDecimal surplus = prosumerClient.getAvailableSurplus(sellerProfileId);
            if (surplus.compareTo(req.energyAmountKwh()) < 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Insufficient surplus: available=" + surplus + " kWh, requested=" + req.energyAmountKwh() + " kWh");
            }
        }

        EnergyListing listing = new EnergyListing();
        listing.setSellerId(sellerId);
        listing.setEnergyAmountKwh(req.energyAmountKwh());
        listing.setPricePerKwh(req.pricePerKwh());
        return listingRepo.save(listing);
    }

    public Page<EnergyListing> getListings(Pageable pageable) {
        return listingRepo.findAllByOrderByCreatedAtDesc(pageable);
    }

    public EnergyListing getListingById(UUID id) {
        return listingRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Listing not found"));
    }

    @Transactional
    public EnergyListing cancelListing(UUID listingId, UUID sellerId) {
        EnergyListing listing = getListingById(listingId);
        if (!listing.getSellerId().equals(sellerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not own this listing");
        }
        if (listing.getStatus() == EnergyListing.Status.COMPLETED
                || listing.getStatus() == EnergyListing.Status.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cannot cancel a listing in status: " + listing.getStatus());
        }
        // Guard: reject if any transactions are mid-settlement
        if (listing.getStatus() == EnergyListing.Status.MATCHED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot cancel: listing is fully matched and pending settlement");
        }
        listing.setStatus(EnergyListing.Status.CANCELLED);
        return listingRepo.save(listing);
    }

    // ── Orders ────────────────────────────────────────────────────────────────

    @Transactional
    public EnergyOrder createOrder(UUID buyerId, OrderRequest req) {
        EnergyOrder order = new EnergyOrder();
        order.setBuyerId(buyerId);
        order.setRequestedEnergyKwh(req.requestedEnergyKwh());
        order.setMaximumPricePerKwh(req.maximumPricePerKwh());
        return orderRepo.save(order);
    }

    public Page<EnergyOrder> getOrders(UUID buyerId, Pageable pageable) {
        return orderRepo.findByBuyerIdOrderByCreatedAtDesc(buyerId, pageable);
    }

    public EnergyOrder getOrderById(UUID id) {
        return orderRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
    }

    @Transactional
    public EnergyOrder cancelOrder(UUID orderId, UUID buyerId) {
        EnergyOrder order = getOrderById(orderId);
        if (!order.getBuyerId().equals(buyerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not own this order");
        }
        if (order.getStatus() == EnergyOrder.Status.MATCHED
                || order.getStatus() == EnergyOrder.Status.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cannot cancel order in status: " + order.getStatus());
        }
        order.setStatus(EnergyOrder.Status.CANCELLED);
        return orderRepo.save(order);
    }

    public long countActiveListings(UUID sellerId) {
        return listingRepo.countBySellerIdAndStatusIn(sellerId,
                List.of(EnergyListing.Status.OPEN, EnergyListing.Status.PARTIALLY_MATCHED));
    }

    public long countActiveOrders(UUID buyerId) {
        return orderRepo.countByBuyerIdAndStatusIn(buyerId,
                List.of(EnergyOrder.Status.OPEN, EnergyOrder.Status.PARTIALLY_MATCHED));
    }
}
