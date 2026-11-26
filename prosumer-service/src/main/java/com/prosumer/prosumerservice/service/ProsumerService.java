package com.prosumer.prosumerservice.service;

import com.prosumer.prosumerservice.dto.*;
import com.prosumer.prosumerservice.entity.ProsumerProfile;
import com.prosumer.prosumerservice.entity.TelemetryReading;
import com.prosumer.prosumerservice.repository.ProsumerProfileRepository;
import com.prosumer.prosumerservice.repository.TelemetryReadingRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class ProsumerService {

    private final ProsumerProfileRepository profileRepo;
    private final TelemetryReadingRepository telemetryRepo;

    public ProsumerService(ProsumerProfileRepository profileRepo,
                           TelemetryReadingRepository telemetryRepo) {
        this.profileRepo = profileRepo;
        this.telemetryRepo = telemetryRepo;
    }

    // ── Profile ──────────────────────────────────────────────────────────────

    @Transactional
    public ProsumerProfile createProfile(UUID userId, String fullName, ProfileRequest req) {
        if (profileRepo.existsByUserId(userId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Profile already exists");
        }
        ProsumerProfile p = new ProsumerProfile();
        p.setUserId(userId);
        p.setFullName(fullName);
        p.setAddress(req.address());
        p.setGridConnectionId(req.gridConnectionId());
        p.setSolarCapacityKw(req.solarCapacityKw());
        p.setBatteryCapacityKwh(req.batteryCapacityKwh());
        return profileRepo.save(p);
    }

    public ProsumerProfile getProfileByUserId(UUID userId) {
        return profileRepo.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));
    }

    public ProsumerProfile getProfileById(UUID profileId) {
        return profileRepo.findById(profileId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));
    }

    @Transactional
    public ProsumerProfile updateProfile(UUID userId, ProfileRequest req) {
        ProsumerProfile p = getProfileByUserId(userId);
        p.setAddress(req.address());
        p.setGridConnectionId(req.gridConnectionId());
        p.setSolarCapacityKw(req.solarCapacityKw());
        p.setBatteryCapacityKwh(req.batteryCapacityKwh());
        return profileRepo.save(p);
    }

    private ProsumerProfile getOrCreateDefaultProfile(UUID userId) {
        return profileRepo.findByUserId(userId).orElseGet(() -> {
            ProsumerProfile p = new ProsumerProfile();
            p.setUserId(userId);
            p.setFullName("Prosumer");
            p.setAddress("Default Solar Site");
            p.setGridConnectionId("GRID-" + userId.toString().substring(0, 8).toUpperCase());
            p.setSolarCapacityKw(new BigDecimal("5.000"));
            p.setBatteryCapacityKwh(new BigDecimal("10.000"));
            return profileRepo.save(p);
        });
    }

    // ── Telemetry ────────────────────────────────────────────────────────────

    @Transactional
    public TelemetryReading ingestReading(UUID userId, TelemetryRequest req) {
        ProsumerProfile profile = getOrCreateDefaultProfile(userId);
        TelemetryReading reading = new TelemetryReading();
        reading.setProsumerId(profile.getId());
        reading.setGeneratedKwh(req.generatedKwh());
        reading.setConsumedKwh(req.consumedKwh());
        reading.setRecordedAt(req.recordedAt() != null ? req.recordedAt() : LocalDateTime.now());
        reading.setSource(req.source() != null ? req.source() : TelemetryReading.Source.SIMULATED);
        return telemetryRepo.save(reading);
    }

    public Page<TelemetryReading> getReadings(UUID userId, LocalDateTime from, LocalDateTime to, Pageable pageable) {
        return profileRepo.findByUserId(userId)
                .map(profile -> {
                    if (from != null && to != null) {
                        return telemetryRepo.findByProsumerIdAndRecordedAtBetweenOrderByRecordedAtDesc(
                                profile.getId(), from, to, pageable);
                    }
                    return telemetryRepo.findByProsumerIdOrderByRecordedAtDesc(profile.getId(), pageable);
                })
                .orElseGet(() -> Page.empty(pageable));
    }

    public TelemetryReading getLatestReading(UUID userId) {
        ProsumerProfile profile = getProfileByUserId(userId);
        return telemetryRepo.findTopByProsumerIdOrderByRecordedAtDesc(profile.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No telemetry readings found"));
    }

    /** Used internally by Market Service to check available surplus. */
    public BigDecimal getAvailableSurplus(UUID profileId) {
        return telemetryRepo.findTopByProsumerIdOrderByRecordedAtDesc(profileId)
                .map(r -> r.getNetKwh().max(BigDecimal.ZERO))
                .orElse(BigDecimal.ZERO);
    }

    public TelemetrySummaryResponse getSummary(UUID userId) {
        return profileRepo.findByUserId(userId)
                .map(profile -> {
                    UUID pid = profile.getId();
                    BigDecimal totalGenerated = telemetryRepo.sumGeneratedByProsumerId(pid);
                    BigDecimal totalConsumed  = telemetryRepo.sumConsumedByProsumerId(pid);
                    BigDecimal surplus = telemetryRepo.findTopByProsumerIdOrderByRecordedAtDesc(pid)
                            .map(r -> r.getNetKwh().max(BigDecimal.ZERO))
                            .orElse(BigDecimal.ZERO);
                    return new TelemetrySummaryResponse(totalGenerated, totalConsumed, surplus);
                })
                .orElseGet(() -> new TelemetrySummaryResponse(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO));
    }
}
