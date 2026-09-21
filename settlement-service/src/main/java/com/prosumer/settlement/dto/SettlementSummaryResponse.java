package com.prosumer.settlement.dto;

import java.math.BigDecimal;

public record SettlementSummaryResponse(
        long completedTradesCount,
        BigDecimal totalEnergyKwh,
        BigDecimal totalSettlementAmount
) {}
