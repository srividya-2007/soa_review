package com.prosumer.auth.service;

import com.prosumer.auth.dto.AuthResponse;
import com.prosumer.auth.dto.LoginRequest;
import com.prosumer.auth.dto.RegisterRequest;
import com.prosumer.auth.entity.User;
import com.prosumer.auth.repository.UserRepository;
import com.prosumer.auth.security.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepo;
    private final PasswordEncoder encoder;
    private final JwtUtil jwtUtil;

    public AuthService(UserRepository userRepo, PasswordEncoder encoder, JwtUtil jwtUtil) {
        this.userRepo = userRepo;
        this.encoder  = encoder;
        this.jwtUtil  = jwtUtil;
    }

    // ── Registration ──────────────────────────────────────────────────────────

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepo.existsByEmail(req.email())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already in use");
        }
        if ("ADMIN".equalsIgnoreCase(req.role())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Admin registration is not allowed via public signup");
        }
        User user = new User();
        user.setEmail(req.email());
        user.setPasswordHash(encoder.encode(req.password()));
        user.setFullName(req.fullName());
        if (req.phone() != null && !req.phone().isBlank()) {
            user.setPhone(req.phone());
        }
        User.Role assignedRole = "CONSUMER".equalsIgnoreCase(req.role())
                ? User.Role.CONSUMER : User.Role.PROSUMER;
        user.setRole(assignedRole);
        userRepo.save(user);
        return buildResponse(user);
    }

    // ── Login Step 1: validate credentials only (no JWT yet) ─────────────────

    /**
     * Validates email + password. Throws 401 on mismatch.
     * Does NOT return any token — caller must trigger OTP flow next.
     */
    public void validateCredentials(LoginRequest req) {
        User user = userRepo.findByEmail(req.email().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "Invalid email or password"));
        if (!encoder.matches(req.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
    }

    // ── Login Step 2: OTP verified → issue JWT ────────────────────────────────

    public AuthResponse loginAfterOtp(String email) {
        User user = userRepo.findByEmail(email.toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "User not found"));
        return buildResponse(user);
    }

    // ── Token refresh ─────────────────────────────────────────────────────────

    public AuthResponse refresh(String refreshToken) {
        try {
            UUID userId = jwtUtil.validateRefreshToken(refreshToken);
            User user = userRepo.findById(userId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                            "User not found"));
            return buildResponse(user);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "Invalid or expired refresh token");
        }
    }

    // ── Profile ───────────────────────────────────────────────────────────────

    public User getCurrentUser(UUID userId) {
        return userRepo.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "User not found"));
    }

    // ── Internal ──────────────────────────────────────────────────────────────

    private AuthResponse buildResponse(User user) {
        return new AuthResponse(
                jwtUtil.generateAccessToken(user),
                jwtUtil.generateRefreshToken(user),
                jwtUtil.getAccessTtlSeconds(),
                user.getId(),
                user.getRole().name()
        );
    }
}
