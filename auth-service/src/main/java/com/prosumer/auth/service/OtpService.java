package com.prosumer.auth.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Prosumex OTP Service.
 *
 * Login flow:
 *   1. User submits email + password → AuthController.login() calls generateLoginOtp()
 *   2. OTP sent via Gmail SMTP — never returned in API response
 *   3. User submits OTP → verifyOtp() → JWT issued
 *
 * Security:
 *   - 6-digit cryptographically random OTP
 *   - 5-minute TTL
 *   - Max 5 verification attempts
 *   - Single-use (invalidated on first successful verify)
 *   - 60-second resend cooldown
 *   - OTP is NEVER included in any API response
 */
@Service
public class OtpService {

    private static final Logger log = LoggerFactory.getLogger(OtpService.class);
    private static final long OTP_TTL_MS       = 5 * 60 * 1000L; // 5 minutes
    private static final long RESEND_COOLDOWN_MS = 60 * 1000L;   // 60 seconds
    private static final int  MAX_ATTEMPTS      = 5;

    private record OtpEntry(String otp, Instant createdAt, Instant expiresAt,
                             int attempts, boolean used) {}

    private final Map<String, OtpEntry> store = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();
    private final JavaMailSender mailSender;

    @Value("${app.mail.from:lankasrividya07@gmail.com}")
    private String fromEmail;

    public OtpService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    // ── Generate & send OTP for login ─────────────────────────────────────────

    /**
     * Generates a 6-digit OTP, stores it, and sends to the given email.
     * OTP is NOT returned — it is only sent via email.
     */
    public void generateLoginOtp(String email) {
        String key = email.toLowerCase();
        String otp = String.format("%06d", random.nextInt(1_000_000));
        store.put(key, new OtpEntry(otp, Instant.now(),
                Instant.now().plusMillis(OTP_TTL_MS), 0, false));
        log.info("[OTP] Generated login OTP for {}", email);
        sendEmail(email, otp);
    }

    // ── Verify OTP ────────────────────────────────────────────────────────────

    public boolean verifyOtp(String email, String providedOtp) {
        String key = email.toLowerCase();
        OtpEntry entry = store.get(key);
        if (entry == null || entry.used()) return false;
        if (Instant.now().isAfter(entry.expiresAt())) {
            store.remove(key);
            return false;
        }
        if (entry.attempts() >= MAX_ATTEMPTS) {
            store.remove(key);
            return false;
        }
        if (!entry.otp().equals(providedOtp)) {
            store.put(key, new OtpEntry(entry.otp(), entry.createdAt(), entry.expiresAt(),
                    entry.attempts() + 1, false));
            return false;
        }
        // Success — mark as used
        store.put(key, new OtpEntry(entry.otp(), entry.createdAt(), entry.expiresAt(),
                entry.attempts(), true));
        log.info("[OTP] OTP verified successfully for {}", email);
        return true;
    }

    public boolean isExpired(String email) {
        OtpEntry entry = store.get(email.toLowerCase());
        if (entry == null) return true;
        return Instant.now().isAfter(entry.expiresAt());
    }

    public long remainingAttempts(String email) {
        OtpEntry entry = store.get(email.toLowerCase());
        if (entry == null) return 0;
        return Math.max(0, MAX_ATTEMPTS - entry.attempts());
    }

    public long resendCooldownSeconds(String email) {
        OtpEntry entry = store.get(email.toLowerCase());
        if (entry == null) return 0;
        long elapsedMs = Instant.now().toEpochMilli() - entry.createdAt().toEpochMilli();
        long remaining = RESEND_COOLDOWN_MS - elapsedMs;
        return remaining > 0 ? (remaining / 1000) + 1 : 0;
    }

    public void invalidate(String email) {
        store.remove(email.toLowerCase());
    }

    // ── Email ─────────────────────────────────────────────────────────────────

    private void sendEmail(String toEmail, String otp) {
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(fromEmail);
            msg.setTo(toEmail);
            msg.setSubject("Prosumex \u2013 Login Verification OTP");
            msg.setText(
                "Hello User,\n\n" +
                "Your Prosumex login verification OTP is:\n\n" +
                "    " + otp + "\n\n" +
                "This OTP expires in 5 minutes. Do not share it with anyone.\n\n" +
                "If you did not request this, please ignore this email.\n\n" +
                "Thank you,\n" +
                "Prosumex Team"
            );
            mailSender.send(msg);
            log.info("[OTP] Login OTP email sent to {}", toEmail);
        } catch (Exception e) {
            log.error("[OTP] Failed to send email to {}: {}", toEmail, e.getMessage());
            // Do NOT rethrow — OTP is still stored; user can resend
        }
    }
}
