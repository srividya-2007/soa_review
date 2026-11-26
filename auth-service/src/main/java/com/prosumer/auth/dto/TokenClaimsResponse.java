package com.prosumer.auth.dto;

public record TokenClaimsResponse(
        boolean valid,
        String userId,
        String email,
        String role,
        String issuedAt,
        String expiresAt,
        String error
) {}
