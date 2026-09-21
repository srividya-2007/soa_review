package com.prosumer.market.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record MatchResult(
        UUID orderId,
        String matchingStatus,   // FULLY_MATCHED | PARTIALLY_MATCHED | NO_MATCH
        List<MatchEntry> matches
) {
    public record MatchEntry(
            UUID transactionId,
            UUID buyer,
            UUID seller,
            BigDecimal energyKwh,
            BigDecimal pricePerKwh,
            BigDecimal totalAmount
    ) {}
}
