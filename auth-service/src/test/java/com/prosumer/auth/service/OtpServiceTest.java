package com.prosumer.auth.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.lang.reflect.Field;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OtpServiceTest {

    @Mock
    private JavaMailSender mailSender;

    private OtpService otpService;

    @BeforeEach
    void setUp() {
        otpService = new OtpService(mailSender);
        doNothing().when(mailSender).send(any(SimpleMailMessage.class));
    }

    @Test
    @DisplayName("generateLoginOtp: dispatches email and validates correct OTP verification")
    void generateAndVerifyOtp_Success() throws Exception {
        String email = "alice@prosumex.com";
        otpService.generateLoginOtp(email);

        verify(mailSender, times(1)).send(any(SimpleMailMessage.class));

        // Retrieve generated OTP via reflection for validation
        Field storeField = OtpService.class.getDeclaredField("store");
        storeField.setAccessible(true);
        @SuppressWarnings("unchecked")
        Map<String, Object> store = (Map<String, Object>) storeField.get(otpService);

        Object entry = store.get(email.toLowerCase());
        assertThat(entry).isNotNull();

        // Extract OTP string
        String otp = (String) entry.getClass().getMethod("otp").invoke(entry);
        assertThat(otp).hasSize(6);

        // Verify valid OTP
        boolean verified = otpService.verifyOtp(email, otp);
        assertThat(verified).isTrue();

        // Second verification should fail (single-use OTP)
        boolean secondVerify = otpService.verifyOtp(email, otp);
        assertThat(secondVerify).isFalse();
    }

    @Test
    @DisplayName("verifyOtp: fails when incorrect OTP is provided")
    void verifyOtp_FailsOnIncorrectOtp() {
        String email = "bob@prosumex.com";
        otpService.generateLoginOtp(email);

        boolean verified = otpService.verifyOtp(email, "000000");
        assertThat(verified).isFalse();
    }

    @Test
    @DisplayName("verifyOtp: fails for unknown unrequested email")
    void verifyOtp_FailsForUnknownEmail() {
        boolean verified = otpService.verifyOtp("unknown@prosumex.com", "123456");
        assertThat(verified).isFalse();
    }
}
