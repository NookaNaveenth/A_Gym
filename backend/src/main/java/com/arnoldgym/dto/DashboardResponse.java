package com.arnoldgym.dto;

import java.math.BigDecimal;
import java.util.List;

public record DashboardResponse(
        int month,
        int year,
        long totalActiveMembers,
        long paidInstallments,
        long unpaidInstallments,
        BigDecimal monthCollection,
        BigDecimal totalPendingAmount,
        List<InstallmentResponse> installments
) {}

