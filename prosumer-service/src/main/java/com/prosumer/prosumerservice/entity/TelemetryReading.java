package com.prosumer.prosumerservice.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "telemetry_readings", indexes = {
    @Index(name = "idx_telemetry_prosumer_recorded", columnList = "prosumerId, recordedAt DESC")
})
public class TelemetryReading {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID prosumerId;

    @Column(nullable = false, precision = 12, scale = 4)
    private BigDecimal generatedKwh;

    @Column(nullable = false, precision = 12, scale = 4)
    private BigDecimal consumedKwh;

    /** Computed: generatedKwh - consumedKwh. Positive = surplus. */
    @Column(nullable = false, precision = 12, scale = 4)
    private BigDecimal netKwh;

    @Column(nullable = false)
    private LocalDateTime recordedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Source source;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        netKwh = generatedKwh.subtract(consumedKwh);
    }

    public enum Source { METER, SIMULATED }

    // ── Getters & Setters ────────────────────────────────────────────────────
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getProsumerId() { return prosumerId; }
    public void setProsumerId(UUID prosumerId) { this.prosumerId = prosumerId; }
    public BigDecimal getGeneratedKwh() { return generatedKwh; }
    public void setGeneratedKwh(BigDecimal generatedKwh) { this.generatedKwh = generatedKwh; }
    public BigDecimal getConsumedKwh() { return consumedKwh; }
    public void setConsumedKwh(BigDecimal consumedKwh) { this.consumedKwh = consumedKwh; }
    public BigDecimal getNetKwh() { return netKwh; }
    public LocalDateTime getRecordedAt() { return recordedAt; }
    public void setRecordedAt(LocalDateTime recordedAt) { this.recordedAt = recordedAt; }
    public Source getSource() { return source; }
    public void setSource(Source source) { this.source = source; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
