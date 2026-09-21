package com.prosumer.market.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * HTTP client for Prosumer Service.
 * Uses Spring Cloud LoadBalancer via lb://prosumer-service to round-robin
 * between the two registered prosumer-service instances.
 */
@Component
public class ProsumerServiceClient {

    private static final Logger log = LoggerFactory.getLogger(ProsumerServiceClient.class);

    private final RestTemplate restTemplate;

    public ProsumerServiceClient(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    /**
     * Returns available surplus kWh for the given prosumer profile.
     * Returns BigDecimal.ZERO on any communication failure (fail-open for surplus check).
     */
    public BigDecimal getAvailableSurplus(UUID profileId) {
        try {
            BigDecimal surplus = restTemplate.getForObject(
                    "http://prosumer-service/api/prosumer/profile/{profileId}/surplus",
                    BigDecimal.class, profileId);
            return surplus != null ? surplus : BigDecimal.ZERO;
        } catch (RestClientException e) {
            log.warn("Could not reach Prosumer Service for surplus check on profile {}: {}", profileId, e.getMessage());
            return BigDecimal.ZERO;
        }
    }

    /**
     * Resolves a prosumer profile by userId to get profileId.
     * Returns null on failure.
     */
    public ProsumerProfileDto getProfileByUserId(UUID userId) {
        try {
            return restTemplate.getForObject(
                    "http://prosumer-service/api/prosumer/profile/me",
                    ProsumerProfileDto.class);
        } catch (RestClientException e) {
            log.warn("Could not resolve profile for userId {}: {}", userId, e.getMessage());
            return null;
        }
    }

    public record ProsumerProfileDto(String id, String userId) {}
}
