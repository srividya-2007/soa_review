package com.prosumer.settlement.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "ledger_entries")
public class LedgerEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true)
    private UUID settlementId;

    /** SHA-256 hex of: transactionId|buyerId|sellerId|energyKwh|totalAmount|previousHash */
    @Column(nullable = false, length = 64)
    private String transactionHash;

    /** Hash of the immediately preceding ledger entry (or "000...0" for genesis). */
    @Column(nullable = false, length = 64)
    private String previousHash;

    /** Global sequence number set by LedgerService (lastSeq + 1). */
    @Column(nullable = false, unique = true)
    private Long sequenceNumber;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    // ── Getters & Setters ────────────────────────────────────────────────────
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getSettlementId() { return settlementId; }
    public void setSettlementId(UUID settlementId) { this.settlementId = settlementId; }
    public String getTransactionHash() { return transactionHash; }
    public void setTransactionHash(String transactionHash) { this.transactionHash = transactionHash; }
    public String getPreviousHash() { return previousHash; }
    public void setPreviousHash(String previousHash) { this.previousHash = previousHash; }
    public Long getSequenceNumber() { return sequenceNumber; }
    public void setSequenceNumber(Long sequenceNumber) { this.sequenceNumber = sequenceNumber; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
