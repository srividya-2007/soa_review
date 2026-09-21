package com.prosumer.auth.dto;

import java.util.UUID;

public record AuthResponse(
        String accessToken,
        String refreshToken,
        long expiresIn,      // seconds
        UUID userId,
        String role
) {}
