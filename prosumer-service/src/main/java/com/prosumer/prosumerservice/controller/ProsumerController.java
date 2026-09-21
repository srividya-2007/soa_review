package com.prosumer.prosumerservice.controller;

import com.prosumer.prosumerservice.dto.*;
import com.prosumer.prosumerservice.entity.ProsumerProfile;
import com.prosumer.prosumerservice.entity.TelemetryReading;
import com.prosumer.prosumerservice.service.ProsumerService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@RestController
@RequestMapping("/api/prosumer")
@Tag(name = "Prosumer", description = "Profile and telemetry management")
public class ProsumerController {

    private final ProsumerService service;

    public ProsumerController(ProsumerService service) {
        this.service = service;
    }

    // ── Profile ──────────────────────────────────────────────────────────────

    @PostMapping("/profile")
    @Operation(summary = "Create prosumer profile for the authenticated user")
    public ResponseEntity<ProsumerProfile> createProfile(
            @RequestHeader("X-User-Id") String userId,
            @RequestHeader(value = "X-User-Name", required = false) String fullName,
            @Valid @RequestBody ProfileRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createProfile(UUID.fromString(userId),
                        fullName != null ? fullName : "Unknown", req));
    }

    @GetMapping("/profile/me")
    @Operation(summary = "Get own prosumer profile")
    public ResponseEntity<ProsumerProfile> getMyProfile(@RequestHeader("X-User-Id") String userId) {
        return ResponseEntity.ok(service.getProfileByUserId(UUID.fromString(userId)));
    }

    @PutMapping("/profile/me")
    @Operation(summary = "Update own prosumer profile")
    public ResponseEntity<ProsumerProfile> updateMyProfile(
            @RequestHeader("X-User-Id") String userId,
            @Valid @RequestBody ProfileRequest req) {
        return ResponseEntity.ok(service.updateProfile(UUID.fromString(userId), req));
    }

    /** Internal endpoint used by Market Service to resolve profile by ID. */
    @GetMapping("/profile/{profileId}")
    @Operation(summary = "[Internal] Get profile by ID")
    public ResponseEntity<ProsumerProfile> getProfileById(@PathVariable UUID profileId) {
        return ResponseEntity.ok(service.getProfileById(profileId));
    }

    /** Internal: get available surplus for a profile. Used by Market Service for validation. */
    @GetMapping("/profile/{profileId}/surplus")
    @Operation(summary = "[Internal] Get available surplus kWh for a prosumer profile")
    public ResponseEntity<BigDecimal> getAvailableSurplus(@PathVariable UUID profileId) {
        return ResponseEntity.ok(service.getAvailableSurplus(profileId));
    }

    // ── Telemetry ────────────────────────────────────────────────────────────

    @PostMapping("/telemetry")
    @Operation(summary = "Ingest a telemetry reading")
    public ResponseEntity<TelemetryReading> ingestTelemetry(
            @RequestHeader("X-User-Id") String userId,
            @Valid @RequestBody TelemetryRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.ingestReading(UUID.fromString(userId), req));
    }

    @GetMapping("/telemetry")
    @Operation(summary = "List telemetry readings (paginated, optional date range)")
    public ResponseEntity<Page<TelemetryReading>> getTelemetry(
            @RequestHeader("X-User-Id") String userId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.getReadings(UUID.fromString(userId), from, to, PageRequest.of(page, size)));
    }

    @GetMapping("/telemetry/latest")
    @Operation(summary = "Get the most recent telemetry reading")
    public ResponseEntity<TelemetryReading> getLatestTelemetry(@RequestHeader("X-User-Id") String userId) {
        return ResponseEntity.ok(service.getLatestReading(UUID.fromString(userId)));
    }

    @GetMapping("/telemetry/summary")
    @Operation(summary = "Get aggregated telemetry summary for dashboard")
    public ResponseEntity<TelemetrySummaryResponse> getSummary(@RequestHeader("X-User-Id") String userId) {
        return ResponseEntity.ok(service.getSummary(UUID.fromString(userId)));
    }
}
