package com.prosumer.auth.security;

import com.prosumer.auth.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

/**
 * JWT utility: issues signed access and refresh tokens.
 * Access token TTL:  15 minutes
 * Refresh token TTL: 7 days
 */
@Component
public class JwtUtil {

    private static final long ACCESS_TTL_MS  = 15L * 60 * 1000;         // 15 min
    private static final long REFRESH_TTL_MS = 7L * 24 * 60 * 60 * 1000; // 7 days

    @Value("${jwt.secret}")
    private String secret;

    private SecretKey key() {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public String generateAccessToken(User user) {
        return Jwts.builder()
                .subject(user.getId().toString())
                .claim("email", user.getEmail())
                .claim("role", user.getRole().name())
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + ACCESS_TTL_MS))
                .signWith(key())
                .compact();
    }

    public String generateRefreshToken(User user) {
        return Jwts.builder()
                .subject(user.getId().toString())
                .claim("type", "refresh")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + REFRESH_TTL_MS))
                .signWith(key())
                .compact();
    }

    /** Validates a refresh token and returns the userId from its subject. */
    public UUID validateRefreshToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key())
                .build()
                .parseSignedClaims(token)
                .getPayload();
        if (!"refresh".equals(claims.get("type", String.class))) {
            throw new IllegalArgumentException("Not a refresh token");
        }
        return UUID.fromString(claims.getSubject());
    }

    public long getAccessTtlSeconds() {
        return ACCESS_TTL_MS / 1000;
    }

    /** Parse and validate a token; throws JwtException on failure (including ExpiredJwtException). */
    public Claims parseAndValidate(String token) {
        return Jwts.parser()
                .verifyWith(key())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
