package com.arnoldgym.dto;

import java.math.BigDecimal;

public record SettingsResponse(
        Long id,
        String gymName,
        String address,
        String contactNumber,
        BigDecimal defaultMonthlyFee,
        String defaultTheme,
        String defaultDashboardFilter
) {}

