package com.prosumer.market.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "energy_orders")
public class EnergyOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID buyerId;           // from JWT — never from request body

    @Column(nullable = false, precision = 12, scale = 4)
    private BigDecimal requestedEnergyKwh;

    @Column(nullable = false, precision = 12, scale = 4)
    private BigDecimal remainingEnergyKwh;  // decrements on match

    @Column(nullable = false, precision = 10, scale = 4)
    private BigDecimal maximumPricePerKwh;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = updatedAt = LocalDateTime.now();
        if (status == null) status = Status.OPEN;
        remainingEnergyKwh = requestedEnergyKwh;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public enum Status { OPEN, PARTIALLY_MATCHED, MATCHED, CANCELLED }

    public void recalculateStatus() {
        if (remainingEnergyKwh.compareTo(BigDecimal.ZERO) == 0) {
            status = Status.MATCHED;
        } else if (remainingEnergyKwh.compareTo(requestedEnergyKwh) < 0) {
            status = Status.PARTIALLY_MATCHED;
        } else {
            status = Status.OPEN;
        }
    }

    // ── Getters & Setters ────────────────────────────────────────────────────
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getBuyerId() { return buyerId; }
    public void setBuyerId(UUID buyerId) { this.buyerId = buyerId; }
    public BigDecimal getRequestedEnergyKwh() { return requestedEnergyKwh; }
    public void setRequestedEnergyKwh(BigDecimal requestedEnergyKwh) { this.requestedEnergyKwh = requestedEnergyKwh; }
    public BigDecimal getRemainingEnergyKwh() { return remainingEnergyKwh; }
    public void setRemainingEnergyKwh(BigDecimal remainingEnergyKwh) { this.remainingEnergyKwh = remainingEnergyKwh; }
    public BigDecimal getMaximumPricePerKwh() { return maximumPricePerKwh; }
    public void setMaximumPricePerKwh(BigDecimal maximumPricePerKwh) { this.maximumPricePerKwh = maximumPricePerKwh; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
