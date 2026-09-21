package com.prosumer.market.controller;

import com.prosumer.market.dto.*;
import com.prosumer.market.entity.EnergyListing;
import com.prosumer.market.entity.EnergyOrder;
import com.prosumer.market.service.MarketService;
import com.prosumer.market.service.MatchingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/market")
@Tag(name = "Market", description = "Energy listings, orders, and matching")
public class MarketController {

    private final MarketService marketService;
    private final MatchingService matchingService;

    public MarketController(MarketService marketService, MatchingService matchingService) {
        this.marketService = marketService;
        this.matchingService = matchingService;
    }

    // ── Listings ─────────────────────────────────────────────────────────────

    @PostMapping("/listings")
    @Operation(summary = "Create an energy listing (seller = authenticated user)")
    public ResponseEntity<EnergyListing> createListing(
            @RequestHeader("X-User-Id") String userId,
            @RequestHeader(value = "X-Profile-Id", required = false) String profileId,
            @Valid @RequestBody ListingRequest req) {
        UUID sellerProfileId = profileId != null ? UUID.fromString(profileId) : null;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(marketService.createListing(UUID.fromString(userId), sellerProfileId, req));
    }

    @GetMapping("/listings")
    @Operation(summary = "List all energy listings (paginated)")
    public ResponseEntity<Page<EnergyListing>> getListings(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(marketService.getListings(PageRequest.of(page, size)));
    }

    @GetMapping("/listings/{id}")
    @Operation(summary = "Get a single listing by ID")
    public ResponseEntity<EnergyListing> getListing(@PathVariable UUID id) {
        return ResponseEntity.ok(marketService.getListingById(id));
    }

    @DeleteMapping("/listings/{id}")
    @Operation(summary = "Cancel a listing (only seller can cancel)")
    public ResponseEntity<EnergyListing> cancelListing(
            @PathVariable UUID id,
            @RequestHeader("X-User-Id") String userId) {
        return ResponseEntity.ok(marketService.cancelListing(id, UUID.fromString(userId)));
    }

    // ── Orders ────────────────────────────────────────────────────────────────

    @PostMapping("/orders")
    @Operation(summary = "Create a buy order (buyer = authenticated user)")
    public ResponseEntity<EnergyOrder> createOrder(
            @RequestHeader("X-User-Id") String userId,
            @Valid @RequestBody OrderRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(marketService.createOrder(UUID.fromString(userId), req));
    }

    @GetMapping("/orders")
    @Operation(summary = "List own buy orders")
    public ResponseEntity<Page<EnergyOrder>> getOrders(
            @RequestHeader("X-User-Id") String userId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(marketService.getOrders(UUID.fromString(userId), PageRequest.of(page, size)));
    }

    @GetMapping("/orders/{id}")
    @Operation(summary = "Get a single order by ID")
    public ResponseEntity<EnergyOrder> getOrder(@PathVariable UUID id) {
        return ResponseEntity.ok(marketService.getOrderById(id));
    }

    @PostMapping("/orders/{id}/match")
    @Operation(summary = "Trigger the matching algorithm for an order")
    public ResponseEntity<MatchResult> matchOrder(@PathVariable UUID id) {
        return ResponseEntity.ok(matchingService.matchOrder(id));
    }

    @DeleteMapping("/orders/{id}")
    @Operation(summary = "Cancel a buy order")
    public ResponseEntity<EnergyOrder> cancelOrder(
            @PathVariable UUID id,
            @RequestHeader("X-User-Id") String userId) {
        return ResponseEntity.ok(marketService.cancelOrder(id, UUID.fromString(userId)));
    }
}
