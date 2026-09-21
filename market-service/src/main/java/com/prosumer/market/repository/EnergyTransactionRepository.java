package com.prosumer.market.repository;

import com.prosumer.market.entity.EnergyTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface EnergyTransactionRepository extends JpaRepository<EnergyTransaction, UUID> {
    List<EnergyTransaction> findByOrderId(UUID orderId);
    List<EnergyTransaction> findByListingId(UUID listingId);
}
