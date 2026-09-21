package com.prosumer.prosumerservice.repository;

import com.prosumer.prosumerservice.entity.TelemetryReading;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

public interface TelemetryReadingRepository extends JpaRepository<TelemetryReading, UUID> {

    Page<TelemetryReading> findByProsumerIdOrderByRecordedAtDesc(UUID prosumerId, Pageable pageable);

    Page<TelemetryReading> findByProsumerIdAndRecordedAtBetweenOrderByRecordedAtDesc(
            UUID prosumerId, LocalDateTime from, LocalDateTime to, Pageable pageable);

    Optional<TelemetryReading> findTopByProsumerIdOrderByRecordedAtDesc(UUID prosumerId);

    @Query("SELECT COALESCE(SUM(t.generatedKwh), 0) FROM TelemetryReading t WHERE t.prosumerId = :prosumerId")
    BigDecimal sumGeneratedByProsumerId(@Param("prosumerId") UUID prosumerId);

    @Query("SELECT COALESCE(SUM(t.consumedKwh), 0) FROM TelemetryReading t WHERE t.prosumerId = :prosumerId")
    BigDecimal sumConsumedByProsumerId(@Param("prosumerId") UUID prosumerId);
}
