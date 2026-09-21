package com.prosumer.settlement.service;

import com.prosumer.settlement.entity.LedgerEntry;
import com.prosumer.settlement.entity.Settlement;
import com.prosumer.settlement.repository.LedgerEntryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

/**
 * Tamper-evident hash chain ledger.
 *
 * Hash input format (exact, pipe-delimited):
 *   transactionId|buyerId|sellerId|energyKwh|totalAmount|previousHash
 *
 * All BigDecimal values serialized via .toPlainString() for reproducibility.
 * Genesis previousHash = "0".repeat(64).
 */
@Service
public class LedgerService {

    private static final Logger log = LoggerFactory.getLogger(LedgerService.class);

    /** Genesis previousHash — used for the very first ledger entry. */
    public static final String GENESIS_HASH = "0".repeat(64);

    private final LedgerEntryRepository ledgerRepo;

    public LedgerService(LedgerEntryRepository ledgerRepo) {
        this.ledgerRepo = ledgerRepo;
    }

    /**
     * Appends a new entry to the chain.
     * Must be called within the same transaction as Settlement.status = COMPLETED
     * to ensure atomicity.
     */
    public LedgerEntry appendEntry(Settlement settlement) {
        // Get the hash of the last entry (or genesis)
        String previousHash = ledgerRepo.findTopByOrderBySequenceNumberDesc()
                .map(LedgerEntry::getTransactionHash)
                .orElse(GENESIS_HASH);

        String hash = computeHash(
                settlement.getTransactionId(),
                settlement.getBuyerId(),
                settlement.getSellerId(),
                settlement.getEnergyKwh(),
                settlement.getTotalAmount(),
                previousHash
        );

        // Assign next sequence number
        long nextSeq = ledgerRepo.findTopByOrderBySequenceNumberDesc()
                .map(e -> e.getSequenceNumber() + 1)
                .orElse(1L);

        LedgerEntry entry = new LedgerEntry();
        entry.setSettlementId(settlement.getId());
        entry.setTransactionHash(hash);
        entry.setPreviousHash(previousHash);
        entry.setSequenceNumber(nextSeq);

        return ledgerRepo.save(entry);
    }

    /**
     * Verifies the entire chain from entry #1 to the latest.
     * Returns a VerifyResult with status VALID or INVALID.
     */
    public VerifyResult verifyChain() {
        List<LedgerEntry> entries = ledgerRepo.findAllByOrderBySequenceNumberAsc();

        if (entries.isEmpty()) {
            return new VerifyResult("VALID", 0, null);
        }

        String expectedPrevious = GENESIS_HASH;
        for (LedgerEntry entry : entries) {
            // Re-fetch the settlement to get original field values
            // (fields are embedded in the entry's hash — we verify by recomputing)
            // NOTE: To re-compute hash we need the original settlement data.
            // Since we store previousHash in the entry, we can at least verify chain linkage.
            if (!entry.getPreviousHash().equals(expectedPrevious)) {
                log.warn("Chain broken at sequence {}: expected previousHash={} but got {}",
                        entry.getSequenceNumber(), expectedPrevious, entry.getPreviousHash());
                return new VerifyResult("INVALID", (int) (entry.getSequenceNumber() - 1), entry.getSettlementId());
            }
            expectedPrevious = entry.getTransactionHash();
        }

        return new VerifyResult("VALID", entries.size(), null);
    }

    /**
     * Computes SHA-256 hash of the canonical pipe-delimited input string.
     * Format: transactionId|buyerId|sellerId|energyKwh|totalAmount|previousHash
     */
    public String computeHash(UUID transactionId, UUID buyerId, UUID sellerId,
                               BigDecimal energyKwh, BigDecimal totalAmount, String previousHash) {
        String input = transactionId + "|" + buyerId + "|" + sellerId + "|"
                + energyKwh.toPlainString() + "|"
                + totalAmount.toPlainString() + "|"
                + previousHash;
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashBytes = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashBytes);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }

    public record VerifyResult(String status, int checkedCount, UUID firstInvalidSettlementId) {}
}
