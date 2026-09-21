package com.prosumer.prosumerservice.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record ProfileRequest(
        String address,
        String gridConnectionId,
        @DecimalMin("0") BigDecimal solarCapacityKw,
        @DecimalMin("0") BigDecimal batteryCapacityKwh
) {}
