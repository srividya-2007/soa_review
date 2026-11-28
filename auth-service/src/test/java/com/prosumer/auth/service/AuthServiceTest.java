package com.prosumer.auth.service;

import com.prosumer.auth.dto.AuthResponse;
import com.prosumer.auth.dto.LoginRequest;
import com.prosumer.auth.dto.RegisterRequest;
import com.prosumer.auth.entity.User;
import com.prosumer.auth.repository.UserRepository;
import com.prosumer.auth.security.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepo;

    @Mock
    private PasswordEncoder encoder;

    @Mock
    private JwtUtil jwtUtil;

    @InjectMocks
    private AuthService authService;

    private User sampleUser;
    private final UUID sampleId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        sampleUser = new User();
        ReflectionTestUtils.setField(sampleUser, "id", sampleId);
        sampleUser.setEmail("test@prosumex.com");
        sampleUser.setPasswordHash("hashed_password");
        sampleUser.setFullName("Test User");
        sampleUser.setRole(User.Role.PROSUMER);
    }

    @Test
    @DisplayName("register: successfully creates user and returns auth response")
    void register_Success() {
        RegisterRequest req = new RegisterRequest(
                "new@prosumex.com", "secret123", "New User", "+1234567890", "PROSUMER");

        when(userRepo.existsByEmail(req.email())).thenReturn(false);
        when(encoder.encode(req.password())).thenReturn("hashed_secret");
        when(userRepo.save(any(User.class))).thenAnswer(invocation -> {
            User u = invocation.getArgument(0);
            ReflectionTestUtils.setField(u, "id", sampleId);
            return u;
        });
        when(jwtUtil.generateAccessToken(any(User.class))).thenReturn("access_token");
        when(jwtUtil.generateRefreshToken(any(User.class))).thenReturn("refresh_token");

        AuthResponse resp = authService.register(req);

        assertThat(resp).isNotNull();
        assertThat(resp.accessToken()).isEqualTo("access_token");
        assertThat(resp.role()).isEqualTo("PROSUMER");
        assertThat(resp.userId()).isEqualTo(sampleId);
        verify(userRepo).save(any(User.class));
    }

    @Test
    @DisplayName("register: throws CONFLICT 409 when email is already registered")
    void register_ThrowsConflict_WhenEmailExists() {
        RegisterRequest req = new RegisterRequest(
                "test@prosumex.com", "secret123", "Test User", null, "PROSUMER");

        when(userRepo.existsByEmail(req.email())).thenReturn(true);

        assertThatThrownBy(() -> authService.register(req))
                .isInstanceOf(ResponseStatusException.class)
                .matches(e -> ((ResponseStatusException) e).getStatusCode() == HttpStatus.CONFLICT);
        verify(userRepo, never()).save(any());
    }

    @Test
    @DisplayName("register: throws FORBIDDEN 403 when public registration attempts ADMIN role")
    void register_ThrowsForbidden_WhenRoleIsAdmin() {
        RegisterRequest req = new RegisterRequest(
                "admin@prosumex.com", "secret123", "Admin User", null, "ADMIN");

        assertThatThrownBy(() -> authService.register(req))
                .isInstanceOf(ResponseStatusException.class)
                .matches(e -> ((ResponseStatusException) e).getStatusCode() == HttpStatus.FORBIDDEN);
        verify(userRepo, never()).save(any());
    }

    @Test
    @DisplayName("validateCredentials: succeeds with matching credentials")
    void validateCredentials_Success() {
        LoginRequest req = new LoginRequest("test@prosumex.com", "password123");

        when(userRepo.findByEmail("test@prosumex.com")).thenReturn(Optional.of(sampleUser));
        when(encoder.matches("password123", sampleUser.getPasswordHash())).thenReturn(true);

        authService.validateCredentials(req);
        verify(encoder).matches("password123", sampleUser.getPasswordHash());
    }

    @Test
    @DisplayName("validateCredentials: throws UNAUTHORIZED 401 when password does not match")
    void validateCredentials_ThrowsUnauthorized_WhenPasswordInvalid() {
        LoginRequest req = new LoginRequest("test@prosumex.com", "wrong_password");

        when(userRepo.findByEmail("test@prosumex.com")).thenReturn(Optional.of(sampleUser));
        when(encoder.matches("wrong_password", sampleUser.getPasswordHash())).thenReturn(false);

        assertThatThrownBy(() -> authService.validateCredentials(req))
                .isInstanceOf(ResponseStatusException.class)
                .matches(e -> ((ResponseStatusException) e).getStatusCode() == HttpStatus.UNAUTHORIZED);
    }

    @Test
    @DisplayName("validateCredentials: throws UNAUTHORIZED 401 when user not found")
    void validateCredentials_ThrowsUnauthorized_WhenUserNotFound() {
        LoginRequest req = new LoginRequest("nonexistent@prosumex.com", "password123");

        when(userRepo.findByEmail("nonexistent@prosumex.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.validateCredentials(req))
                .isInstanceOf(ResponseStatusException.class)
                .matches(e -> ((ResponseStatusException) e).getStatusCode() == HttpStatus.UNAUTHORIZED);
    }

    @Test
    @DisplayName("loginAfterOtp: issues JWT tokens on verified email")
    void loginAfterOtp_Success() {
        when(userRepo.findByEmail("test@prosumex.com")).thenReturn(Optional.of(sampleUser));
        when(jwtUtil.generateAccessToken(sampleUser)).thenReturn("new_access_token");
        when(jwtUtil.generateRefreshToken(sampleUser)).thenReturn("new_refresh_token");

        AuthResponse resp = authService.loginAfterOtp("test@prosumex.com");

        assertThat(resp).isNotNull();
        assertThat(resp.accessToken()).isEqualTo("new_access_token");
        assertThat(resp.refreshToken()).isEqualTo("new_refresh_token");
        assertThat(resp.userId()).isEqualTo(sampleId);
        assertThat(resp.role()).isEqualTo("PROSUMER");
    }
}
