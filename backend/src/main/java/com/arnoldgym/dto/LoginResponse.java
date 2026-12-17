package com.arnoldgym.dto;

public record LoginResponse(
        String token,
        String username
) {}

