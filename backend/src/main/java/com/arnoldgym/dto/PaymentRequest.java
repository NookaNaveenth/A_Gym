package com.arnoldgym.dto;

import com.arnoldgym.entity.PaymentMethod;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PaymentRequest(
        @NotNull(message = "Installment ID is required") Long installmentId,
        BigDecimal amount,
        @NotNull(message = "Payment date is required") LocalDate paymentDate,
        @NotNull(message = "Payment method is required") PaymentMethod paymentMethod,
        String upiReference
) {}

