package com.prosumer.auth.dto;

public record OtpVerifyRequest(String email, String otp) {}
