package com.prosumer.settlement.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.UUID;

public record SettlementRequest(
        @NotNull UUID transactionId,
        @NotNull UUID buyerId,
        @NotNull UUID sellerId,
        @NotNull @DecimalMin("0.0001") BigDecimal energyKwh,
        @NotNull @DecimalMin("0.0001") BigDecimal pricePerKwh,
        @NotNull @DecimalMin("0.0001") BigDecimal totalAmount
) {}
