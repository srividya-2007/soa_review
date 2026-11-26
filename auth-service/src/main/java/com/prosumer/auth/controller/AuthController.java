package com.prosumer.auth.controller;

import com.prosumer.auth.dto.*;
import com.prosumer.auth.entity.User;
import com.prosumer.auth.repository.UserRepository;
import com.prosumer.auth.security.JwtUtil;
import com.prosumer.auth.service.AuthService;
import com.prosumer.auth.service.OtpService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication", description = "Prosumex register, login (OTP-based), and token management")
public class AuthController {

    private final AuthService authService;
    private final JwtUtil jwtUtil;
    private final OtpService otpService;
    private final UserRepository userRepo;

    public AuthController(AuthService authService, JwtUtil jwtUtil,
                          OtpService otpService, UserRepository userRepo) {
        this.authService = authService;
        this.jwtUtil = jwtUtil;
        this.otpService = otpService;
        this.userRepo = userRepo;
    }

    // ── Registration ─────────────────────────────────────────────────────────

    @PostMapping("/register")
    @Operation(summary = "Register a new Prosumex account (PROSUMER or CONSUMER)")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(req));
    }

    // ── Login: Step 1 — validate credentials, send OTP ───────────────────────

    @PostMapping("/login")
    @Operation(summary = "Step 1: Validate credentials and dispatch login OTP to registered email")
    public ResponseEntity<Map<String, Object>> login(@Valid @RequestBody LoginRequest req) {
        // Validate credentials — throws 401 if wrong
        authService.validateCredentials(req);
        // Generate OTP and send via Gmail SMTP
        otpService.generateLoginOtp(req.email());
        // Return masked email and pending state (never return JWT here)
        String masked = maskEmail(req.email());
        return ResponseEntity.ok(Map.of(
            "status", "OTP_REQUIRED",
            "message", "A 6-digit OTP has been sent to " + masked + ". Please enter it to complete login.",
            "maskedEmail", masked
        ));
    }

    // ── Login: Step 2 — verify OTP, issue JWT ────────────────────────────────

    @PostMapping("/verify-otp")
    @Operation(summary = "Step 2: Verify login OTP and receive JWT tokens")
    public ResponseEntity<?> verifyLoginOtp(@RequestBody OtpVerifyRequest req) {
        if (otpService.isExpired(req.email())) {
            return ResponseEntity.status(HttpStatus.GONE)
                    .body(Map.of("error", "OTP has expired. Please login again to request a new OTP."));
        }
        boolean valid = otpService.verifyOtp(req.email(), req.otp());
        if (!valid) {
            long remaining = otpService.remainingAttempts(req.email());
            if (remaining <= 0) {
                return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                        .body(Map.of("error", "Too many invalid attempts. Please login again."));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid OTP. " + remaining + " attempt(s) remaining."));
        }
        // OTP verified — generate JWT
        AuthResponse auth = authService.loginAfterOtp(req.email());
        return ResponseEntity.ok(auth);
    }

    // ── Resend OTP ───────────────────────────────────────────────────────────

    @PostMapping("/resend-otp")
    @Operation(summary = "Resend login OTP (60 second cooldown enforced)")
    public ResponseEntity<Map<String, Object>> resendOtp(@RequestBody OtpRequest req) {
        long cooldownSeconds = otpService.resendCooldownSeconds(req.email());
        if (cooldownSeconds > 0) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("error", "Please wait " + cooldownSeconds + " seconds before requesting a new OTP."));
        }
        // Validate the user still exists
        userRepo.findByEmail(req.email().toLowerCase())
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        HttpStatus.NOT_FOUND, "No account found for this email"));
        otpService.generateLoginOtp(req.email());
        return ResponseEntity.ok(Map.of(
            "message", "New OTP sent to " + maskEmail(req.email()),
            "expiresInSeconds", 300
        ));
    }

    // ── Token refresh ─────────────────────────────────────────────────────────

    @PostMapping("/refresh")
    @Operation(summary = "Obtain a new access token via refresh token")
    public ResponseEntity<AuthResponse> refresh(@RequestBody Map<String, String> body) {
        String refreshToken = body.get("refreshToken");
        if (refreshToken == null || refreshToken.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(authService.refresh(refreshToken));
    }

    // ── Logout ───────────────────────────────────────────────────────────────

    @PostMapping("/logout")
    @Operation(summary = "Logout — client must discard stored tokens")
    public ResponseEntity<Map<String, String>> logout() {
        return ResponseEntity.ok(Map.of("message", "Logged out successfully. Please clear your local tokens."));
    }

    // ── Current user ─────────────────────────────────────────────────────────

    @GetMapping("/me")
    @Operation(summary = "Get the currently authenticated user profile")
    public ResponseEntity<UserResponse> me(@RequestHeader("X-User-Id") String userId) {
        User user = authService.getCurrentUser(UUID.fromString(userId));
        return ResponseEntity.ok(new UserResponse(user.getId(), user.getEmail(),
                user.getFullName(), user.getRole().name(), user.getCreatedAt().toString(),
                user.getPhone()));
    }

    // ── JWT Validation (Admin / Demo) ─────────────────────────────────────────

    @PostMapping("/validate")
    @Operation(summary = "Validate a JWT token and return extracted claims (Admin/Demo use)")
    public ResponseEntity<TokenClaimsResponse> validateToken(@RequestBody ValidateTokenRequest req) {
        if (req.token() == null || req.token().isBlank()) {
            return ResponseEntity.ok(new TokenClaimsResponse(false, null, null, null, null, null, "Token is empty"));
        }
        try {
            Claims claims = jwtUtil.parseAndValidate(req.token());
            String issuedAt  = claims.getIssuedAt()   != null ? claims.getIssuedAt().toInstant().toString()   : null;
            String expiresAt = claims.getExpiration() != null ? claims.getExpiration().toInstant().toString() : null;
            return ResponseEntity.ok(new TokenClaimsResponse(
                    true,
                    claims.getSubject(),
                    claims.get("email", String.class),
                    claims.get("role",  String.class),
                    issuedAt, expiresAt, null
            ));
        } catch (ExpiredJwtException e) {
            Claims claims = e.getClaims();
            return ResponseEntity.ok(new TokenClaimsResponse(
                    false,
                    claims.getSubject(),
                    claims.get("email", String.class),
                    claims.get("role",  String.class),
                    claims.getIssuedAt()   != null ? claims.getIssuedAt().toInstant().toString()   : null,
                    claims.getExpiration() != null ? claims.getExpiration().toInstant().toString() : null,
                    "Token has expired"
            ));
        } catch (JwtException e) {
            return ResponseEntity.ok(new TokenClaimsResponse(false, null, null, null, null, null,
                    "Invalid token: " + e.getMessage()));
        }
    }

    // ── Admin: User Management ───────────────────────────────────────────────

    @GetMapping("/admin/users")
    @Operation(summary = "Admin: list all registered users")
    public ResponseEntity<List<UserResponse>> listUsers(@RequestHeader("X-User-Role") String role) {
        if (!"ADMIN".equals(role)) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        List<UserResponse> users = userRepo.findAll().stream()
                .map(u -> new UserResponse(u.getId(), u.getEmail(), u.getFullName(),
                        u.getRole().name(), u.getCreatedAt().toString(), u.getPhone()))
                .collect(Collectors.toList());
        return ResponseEntity.ok(users);
    }

    @GetMapping("/admin/stats")
    @Operation(summary = "Admin: user role statistics")
    public ResponseEntity<Map<String, Object>> userStats(@RequestHeader("X-User-Role") String role) {
        if (!"ADMIN".equals(role)) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        List<User> all = userRepo.findAll();
        long prosumers = all.stream().filter(u -> u.getRole() == User.Role.PROSUMER).count();
        long consumers = all.stream().filter(u -> u.getRole() == User.Role.CONSUMER).count();
        long admins    = all.stream().filter(u -> u.getRole() == User.Role.ADMIN).count();
        return ResponseEntity.ok(Map.of(
                "totalUsers",     all.size(),
                "totalProsumers", prosumers,
                "totalConsumers", consumers,
                "totalAdmins",    admins
        ));
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private String maskEmail(String email) {
        int at = email.indexOf('@');
        if (at <= 2) return email;
        return email.charAt(0) + "***" + email.substring(at - 1);
    }

    // Inner DTO — keeps passwordHash out of responses
    public record UserResponse(UUID id, String email, String fullName,
                               String role, String createdAt, String phone) {}
}
