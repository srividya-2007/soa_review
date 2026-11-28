package com.prosumer.prosumerservice.service;

import com.prosumer.prosumerservice.dto.ProfileRequest;
import com.prosumer.prosumerservice.dto.TelemetryRequest;
import com.prosumer.prosumerservice.dto.TelemetrySummaryResponse;
import com.prosumer.prosumerservice.entity.ProsumerProfile;
import com.prosumer.prosumerservice.entity.TelemetryReading;
import com.prosumer.prosumerservice.repository.ProsumerProfileRepository;
import com.prosumer.prosumerservice.repository.TelemetryReadingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProsumerServiceTest {

    @Mock
    private ProsumerProfileRepository profileRepo;

    @Mock
    private TelemetryReadingRepository telemetryRepo;

    @InjectMocks
    private ProsumerService prosumerService;

    private UUID userId;
    private UUID profileId;
    private ProsumerProfile sampleProfile;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        profileId = UUID.randomUUID();

        sampleProfile = new ProsumerProfile();
        ReflectionTestUtils.setField(sampleProfile, "id", profileId);
        sampleProfile.setUserId(userId);
        sampleProfile.setFullName("Solar Producer");
        sampleProfile.setAddress("123 Clean Energy Way");
        sampleProfile.setGridConnectionId("GRID-PRO-01");
        sampleProfile.setSolarCapacityKw(new BigDecimal("10.000"));
        sampleProfile.setBatteryCapacityKwh(new BigDecimal("15.000"));
    }

    @Test
    @DisplayName("createProfile: successfully creates profile for registered user")
    void createProfile_Success() {
        ProfileRequest req = new ProfileRequest(
                "456 Green Ave", "GRID-02", new BigDecimal("8.0"), new BigDecimal("12.0"));

        when(profileRepo.existsByUserId(userId)).thenReturn(false);
        when(profileRepo.save(any(ProsumerProfile.class))).thenAnswer(invocation -> {
            ProsumerProfile p = invocation.getArgument(0);
            ReflectionTestUtils.setField(p, "id", profileId);
            return p;
        });

        ProsumerProfile created = prosumerService.createProfile(userId, "Solar Producer", req);

        assertThat(created).isNotNull();
        assertThat(created.getUserId()).isEqualTo(userId);
        assertThat(created.getAddress()).isEqualTo("456 Green Ave");
        verify(profileRepo).save(any(ProsumerProfile.class));
    }

    @Test
    @DisplayName("createProfile: throws CONFLICT 409 if profile already exists for user")
    void createProfile_ThrowsConflict_WhenAlreadyExists() {
        ProfileRequest req = new ProfileRequest(
                "456 Green Ave", "GRID-02", new BigDecimal("8.0"), new BigDecimal("12.0"));

        when(profileRepo.existsByUserId(userId)).thenReturn(true);

        assertThatThrownBy(() -> prosumerService.createProfile(userId, "Solar Producer", req))
                .isInstanceOf(ResponseStatusException.class)
                .matches(e -> ((ResponseStatusException) e).getStatusCode() == HttpStatus.CONFLICT);
        verify(profileRepo, never()).save(any());
    }

    @Test
    @DisplayName("getProfileByUserId: throws NOT_FOUND 404 if profile does not exist")
    void getProfileByUserId_ThrowsNotFound() {
        when(profileRepo.findByUserId(userId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> prosumerService.getProfileByUserId(userId))
                .isInstanceOf(ResponseStatusException.class)
                .matches(e -> ((ResponseStatusException) e).getStatusCode() == HttpStatus.NOT_FOUND);
    }

    @Test
    @DisplayName("ingestReading: auto-provisions default profile and persists telemetry reading")
    void ingestReading_Success() {
        TelemetryRequest req = new TelemetryRequest(
                new BigDecimal("12.500"), new BigDecimal("4.200"), LocalDateTime.now(), TelemetryReading.Source.METER);

        when(profileRepo.findByUserId(userId)).thenReturn(Optional.of(sampleProfile));
        when(telemetryRepo.save(any(TelemetryReading.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TelemetryReading reading = prosumerService.ingestReading(userId, req);

        assertThat(reading).isNotNull();
        assertThat(reading.getProsumerId()).isEqualTo(profileId);
        assertThat(reading.getGeneratedKwh()).isEqualByComparingTo(new BigDecimal("12.500"));
        assertThat(reading.getConsumedKwh()).isEqualByComparingTo(new BigDecimal("4.200"));
        verify(telemetryRepo).save(any(TelemetryReading.class));
    }

    @Test
    @DisplayName("getSummary: returns aggregated generation, consumption, and surplus")
    void getSummary_Success() {
        TelemetryReading latest = new TelemetryReading();
        latest.setGeneratedKwh(new BigDecimal("20.0"));
        latest.setConsumedKwh(new BigDecimal("5.0"));
        ReflectionTestUtils.setField(latest, "netKwh", new BigDecimal("15.0"));

        when(profileRepo.findByUserId(userId)).thenReturn(Optional.of(sampleProfile));
        when(telemetryRepo.sumGeneratedByProsumerId(profileId)).thenReturn(new BigDecimal("150.0"));
        when(telemetryRepo.sumConsumedByProsumerId(profileId)).thenReturn(new BigDecimal("60.0"));
        when(telemetryRepo.findTopByProsumerIdOrderByRecordedAtDesc(profileId)).thenReturn(Optional.of(latest));

        TelemetrySummaryResponse summary = prosumerService.getSummary(userId);

        assertThat(summary).isNotNull();
        assertThat(summary.totalGeneratedKwh()).isEqualByComparingTo(new BigDecimal("150.0"));
        assertThat(summary.totalConsumedKwh()).isEqualByComparingTo(new BigDecimal("60.0"));
        assertThat(summary.availableSurplusKwh()).isEqualByComparingTo(new BigDecimal("15.0"));
    }
}
