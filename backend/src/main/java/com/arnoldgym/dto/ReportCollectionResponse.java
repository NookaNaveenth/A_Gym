package com.arnoldgym.dto;

import java.math.BigDecimal;
import java.util.List;

public record ReportCollectionResponse(
        int month,
        int year,
        BigDecimal totalAmount,
        long transactionCount,
        BigDecimal cashAmount,
        long cashCount,
        BigDecimal upiAmount,
        long upiCount,
        List<PaymentResponse> transactions
) {}

