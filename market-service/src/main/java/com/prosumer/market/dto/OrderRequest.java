package com.prosumer.market.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record OrderRequest(
        @NotNull @DecimalMin(value = "0.0001", message = "requestedEnergyKwh must be greater than 0")
        BigDecimal requestedEnergyKwh,

        @NotNull @DecimalMin(value = "0.0001", message = "maximumPricePerKwh must be greater than 0")
        BigDecimal maximumPricePerKwh
) {}
