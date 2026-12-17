package com.arnoldgym.dto;

import java.math.BigDecimal;
import java.util.List;

public record ReportPaidUnpaidResponse(
        int month,
        int year,
        long totalCount,
        long paidCount,
        long unpaidCount,
        BigDecimal paidAmount,
        BigDecimal unpaidAmount,
        List<InstallmentResponse> installments
) {}

