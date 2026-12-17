package com.arnoldgym.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record UpdateSettingsRequest(
        @NotBlank(message = "Gym name is required") String gymName,
        String address,
        String contactNumber,
        @NotNull(message = "Default monthly fee is required")
        @DecimalMin(value = "1.00", message = "Default monthly fee must be positive")
        BigDecimal defaultMonthlyFee,
        String defaultTheme,
        String defaultDashboardFilter
) {}

