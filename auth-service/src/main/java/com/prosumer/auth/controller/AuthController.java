package com.prosumer.auth.controller;

import com.prosumer.auth.dto.AuthResponse;
import com.prosumer.auth.dto.LoginRequest;
import com.prosumer.auth.dto.RegisterRequest;
import com.prosumer.auth.entity.User;
import com.prosumer.auth.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication", description = "Register, login, and token management")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new prosumer account")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(req));
    }

    @PostMapping("/login")
    @Operation(summary = "Login and receive JWT tokens")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req) {
        return ResponseEntity.ok(authService.login(req));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Obtain a new access token via refresh token")
    public ResponseEntity<AuthResponse> refresh(@RequestBody Map<String, String> body) {
        String refreshToken = body.get("refreshToken");
        if (refreshToken == null || refreshToken.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(authService.refresh(refreshToken));
    }

    @GetMapping("/me")
    @Operation(summary = "Get the currently authenticated user")
    public ResponseEntity<UserResponse> me(@RequestHeader("X-User-Id") String userId) {
        User user = authService.getCurrentUser(UUID.fromString(userId));
        return ResponseEntity.ok(new UserResponse(user.getId(), user.getEmail(),
                user.getFullName(), user.getRole().name(), user.getCreatedAt().toString()));
    }

    // Inner DTO — keeps passwordHash out of responses
    public record UserResponse(UUID id, String email, String fullName, String role, String createdAt) {}
}
