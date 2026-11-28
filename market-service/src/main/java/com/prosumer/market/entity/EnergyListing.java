package com.prosumer.market.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "energy_listings")
public class EnergyListing {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID sellerId;          // from JWT — never from request body

    @Column(nullable = false, precision = 12, scale = 4)
    private BigDecimal energyAmountKwh;

    @Column(nullable = false, precision = 12, scale = 4)
    private BigDecimal availableAmountKwh;  // decrements on match

    @Column(nullable = false, precision = 10, scale = 4)
    private BigDecimal pricePerKwh;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status;

    /** Optimistic locking — prevents double-spending under concurrent matches. */
    @Version
    private Long version;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = updatedAt = LocalDateTime.now();
        if (status == null) status = Status.OPEN;
        availableAmountKwh = energyAmountKwh;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public enum Status { OPEN, PARTIALLY_MATCHED, MATCHED, COMPLETED, CANCELLED }

    /** Recomputes status based on available amount. */
    public void recalculateStatus() {
        if (availableAmountKwh.compareTo(BigDecimal.ZERO) == 0) {
            status = Status.MATCHED;
        } else if (availableAmountKwh.compareTo(energyAmountKwh) < 0) {
            status = Status.PARTIALLY_MATCHED;
        } else {
            status = Status.OPEN;
        }
    }

    // ── Getters & Setters ────────────────────────────────────────────────────
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getSellerId() { return sellerId; }
    public void setSellerId(UUID sellerId) { this.sellerId = sellerId; }
    public BigDecimal getEnergyAmountKwh() { return energyAmountKwh; }
    public void setEnergyAmountKwh(BigDecimal energyAmountKwh) { this.energyAmountKwh = energyAmountKwh; }
    public BigDecimal getAvailableAmountKwh() { return availableAmountKwh; }
    public void setAvailableAmountKwh(BigDecimal availableAmountKwh) { this.availableAmountKwh = availableAmountKwh; }
    public BigDecimal getPricePerKwh() { return pricePerKwh; }
    public void setPricePerKwh(BigDecimal pricePerKwh) { this.pricePerKwh = pricePerKwh; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public Long getVersion() { return version; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
