package com.arnoldgym.dto;

import com.arnoldgym.entity.MemberStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record MemberDetailsResponse(
        Long id,
        String memberCode,
        String fullName,
        String mobileNumber,
        String areaAddress,
        LocalDate joiningDate,
        LocalDate billingAnchorDate,
        Integer billingCycleIndex,
        BigDecimal monthlyFee,
        MemberStatus status,
        LocalDate deactivatedAt,
        InstallmentResponse currentInstallment,
        LocalDate nextDueDate,
        String overallPaymentStatus,
        BigDecimal totalPendingAmount,
        List<InstallmentResponse> unpaidInstallments,
        List<InstallmentResponse> allInstallments,
        List<PaymentResponse> paymentHistory
) {}

