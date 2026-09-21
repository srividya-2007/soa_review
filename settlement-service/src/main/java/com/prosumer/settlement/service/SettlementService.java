package com.prosumer.settlement.service;

import com.prosumer.settlement.dto.SettlementRequest;
import com.prosumer.settlement.dto.SettlementSummaryResponse;
import com.prosumer.settlement.entity.Settlement;
import com.prosumer.settlement.repository.LedgerEntryRepository;
import com.prosumer.settlement.repository.SettlementRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class SettlementService {

    private static final Logger log = LoggerFactory.getLogger(SettlementService.class);

    private final SettlementRepository settlementRepo;
    private final LedgerEntryRepository ledgerRepo;
    private final LedgerService ledgerService;

    public SettlementService(SettlementRepository settlementRepo,
                             LedgerEntryRepository ledgerRepo,
                             LedgerService ledgerService) {
        this.settlementRepo = settlementRepo;
        this.ledgerRepo = ledgerRepo;
        this.ledgerService = ledgerService;
    }

    /**
     * Idempotent settlement creation.
     * If a settlement for this transactionId already exists, returns it without
     * creating a duplicate ledger entry.
     */
    @Transactional
    public Settlement processSettlement(SettlementRequest req) {
        // Idempotency check — return existing if already processed
        return settlementRepo.findByTransactionId(req.transactionId())
                .orElseGet(() -> createAndCommitSettlement(req));
    }

    private Settlement createAndCommitSettlement(SettlementRequest req) {
        // Create settlement record in INITIATED state
        Settlement settlement = new Settlement();
        settlement.setTransactionId(req.transactionId());
        settlement.setBuyerId(req.buyerId());
        settlement.setSellerId(req.sellerId());
        settlement.setEnergyKwh(req.energyKwh());
        settlement.setPricePerKwh(req.pricePerKwh());
        settlement.setTotalAmount(req.totalAmount());
        settlement.setStatus(Settlement.Status.PROCESSING);

        try {
            settlement = settlementRepo.save(settlement);
        } catch (DataIntegrityViolationException e) {
            // Race condition: another request created the same transactionId concurrently
            return settlementRepo.findByTransactionId(req.transactionId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Settlement conflict"));
        }

        try {
            // Append to hash-chain ledger
            ledgerService.appendEntry(settlement);

            // Mark COMPLETED
            settlement.setStatus(Settlement.Status.COMPLETED);
            settlement.setCompletedAt(LocalDateTime.now());
            settlement = settlementRepo.save(settlement);

            log.info("Settlement {} completed for transaction {}", settlement.getId(), settlement.getTransactionId());
        } catch (Exception e) {
            log.error("Settlement processing failed for transaction {}: {}", req.transactionId(), e.getMessage());
            settlement.setStatus(Settlement.Status.FAILED);
            settlementRepo.save(settlement);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Settlement processing failed — marked as FAILED");
        }

        return settlement;
    }

    public Settlement getById(UUID id) {
        return settlementRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Settlement not found"));
    }

    public Page<Settlement> getByUserId(UUID userId, Pageable pageable) {
        return settlementRepo.findByUserId(userId, pageable);
    }

    public SettlementSummaryResponse getSummary(UUID userId) {
        return new SettlementSummaryResponse(
                settlementRepo.countCompletedByUserId(userId),
                settlementRepo.sumEnergyByUserId(userId),
                settlementRepo.sumAmountByUserId(userId)
        );
    }
}
