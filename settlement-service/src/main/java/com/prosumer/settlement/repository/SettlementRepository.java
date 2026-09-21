package com.prosumer.settlement.repository;

import com.prosumer.settlement.entity.Settlement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

public interface SettlementRepository extends JpaRepository<Settlement, UUID> {

    Optional<Settlement> findByTransactionId(UUID transactionId);

    /** Prosumer-scoped: settlements where user is buyer OR seller. */
    @Query("SELECT s FROM Settlement s WHERE s.buyerId = :userId OR s.sellerId = :userId ORDER BY s.createdAt DESC")
    Page<Settlement> findByUserId(@Param("userId") UUID userId, Pageable pageable);

    @Query("SELECT COUNT(s) FROM Settlement s WHERE (s.buyerId = :userId OR s.sellerId = :userId) AND s.status = 'COMPLETED'")
    long countCompletedByUserId(@Param("userId") UUID userId);

    @Query("SELECT COALESCE(SUM(s.energyKwh), 0) FROM Settlement s WHERE (s.buyerId = :userId OR s.sellerId = :userId) AND s.status = 'COMPLETED'")
    BigDecimal sumEnergyByUserId(@Param("userId") UUID userId);

    @Query("SELECT COALESCE(SUM(s.totalAmount), 0) FROM Settlement s WHERE (s.buyerId = :userId OR s.sellerId = :userId) AND s.status = 'COMPLETED'")
    BigDecimal sumAmountByUserId(@Param("userId") UUID userId);
}
