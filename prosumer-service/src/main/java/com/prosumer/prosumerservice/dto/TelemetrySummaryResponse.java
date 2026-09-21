package com.prosumer.prosumerservice.dto;

import java.math.BigDecimal;

public record TelemetrySummaryResponse(
        BigDecimal totalGeneratedKwh,
        BigDecimal totalConsumedKwh,
        BigDecimal availableSurplusKwh
) {}
