package com.prosumer.market.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record ListingRequest(
        @NotNull @DecimalMin(value = "0.0001", message = "energyAmountKwh must be greater than 0")
        BigDecimal energyAmountKwh,

        @NotNull @DecimalMin(value = "0.0001", message = "pricePerKwh must be greater than 0")
        BigDecimal pricePerKwh
) {}
