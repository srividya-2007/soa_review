package com.prosumer.prosumerservice.dto;

import com.prosumer.prosumerservice.entity.TelemetryReading;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record TelemetryRequest(
        @NotNull @DecimalMin("0") BigDecimal generatedKwh,
        @NotNull @DecimalMin("0") BigDecimal consumedKwh,
        LocalDateTime recordedAt,     // optional — defaults to now
        TelemetryReading.Source source // optional — defaults to SIMULATED
) {}
