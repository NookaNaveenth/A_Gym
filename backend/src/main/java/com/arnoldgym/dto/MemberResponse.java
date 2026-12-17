package com.arnoldgym.dto;

import com.arnoldgym.entity.MemberStatus;

import java.math.BigDecimal;
import java.time.LocalDate;

public record MemberResponse(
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
        LocalDate nextDueDate,
        long unpaidCount,
        BigDecimal totalPendingAmount
) {}

