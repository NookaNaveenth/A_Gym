package com.arnoldgym.dto;

import com.arnoldgym.entity.PaymentMethod;
import com.arnoldgym.entity.PaymentStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record PaymentResponse(
        Long id,
        Long installmentId,
        Long memberId,
        String memberCode,
        String memberName,
        String mobileNumber,
        LocalDate periodStart,
        LocalDate periodEnd,
        BigDecimal amount,
        LocalDate paymentDate,
        PaymentMethod paymentMethod,
        String upiReference,
        PaymentStatus status,
        String reversalReason,
        Instant reversedAt,
        Instant createdAt
) {}

