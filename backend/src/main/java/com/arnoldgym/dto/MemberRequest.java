package com.arnoldgym.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.math.BigDecimal;
import java.time.LocalDate;

public record MemberRequest(
        @NotBlank(message = "Full name is required") String fullName,
        @NotBlank(message = "Mobile number is required")
        @Pattern(regexp = "^\\d{10}$", message = "Mobile number must be exactly 10 digits")
        String mobileNumber,
        @NotBlank(message = "Area / Address is required") String areaAddress,
        @NotNull(message = "Joining date is required") LocalDate joiningDate,
        @NotNull(message = "Monthly fee is required")
        @DecimalMin(value = "1.00", message = "Monthly fee must be positive")
        BigDecimal monthlyFee
) {}

