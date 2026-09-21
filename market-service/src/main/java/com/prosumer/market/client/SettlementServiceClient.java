package com.prosumer.market.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * HTTP client for Settlement Service.
 * On connectivity failure, returns null — caller must handle by marking
 * the transaction as SETTLEMENT_PENDING for retry.
 */
@Component
public class SettlementServiceClient {

    private static final Logger log = LoggerFactory.getLogger(SettlementServiceClient.class);

    private final RestTemplate restTemplate;

    public SettlementServiceClient(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    /**
     * Creates a settlement for a completed match transaction.
     * @return Settlement ID or null on failure.
     */
    public UUID settle(SettlementRequest request) {
        try {
            SettlementResponse response = restTemplate.postForObject(
                    "http://settlement-service/api/settlement/settlements",
                    request,
                    SettlementResponse.class);
            return response != null ? response.id() : null;
        } catch (RestClientException e) {
            log.error("Settlement Service unreachable for transaction {}: {}", request.transactionId(), e.getMessage());
            return null;
        }
    }

    public record SettlementRequest(
            UUID transactionId,
            UUID buyerId,
            UUID sellerId,
            BigDecimal energyKwh,
            BigDecimal pricePerKwh,
            BigDecimal totalAmount
    ) {}

    public record SettlementResponse(UUID id, String status) {}
}
