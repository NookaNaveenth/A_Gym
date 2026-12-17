package com.arnoldgym.dto;

import jakarta.validation.constraints.NotBlank;

public record ReversePaymentRequest(
        @NotBlank(message = "Reversal reason is required") String reason
) {}

