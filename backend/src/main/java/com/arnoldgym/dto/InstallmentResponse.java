package com.arnoldgym.dto;

import com.arnoldgym.entity.InstallmentStatus;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InstallmentResponse(
        Long id,
        Long memberId,
        String memberCode,
        String memberName,
        String mobileNumber,
        LocalDate periodStart,
        LocalDate periodEnd,
        LocalDate dueDate,
        BigDecimal amount,
        InstallmentStatus status,
        boolean oldestUnpaidForMember
) {}

