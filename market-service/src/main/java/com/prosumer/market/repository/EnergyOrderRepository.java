package com.prosumer.market.repository;

import com.prosumer.market.entity.EnergyOrder;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EnergyOrderRepository extends JpaRepository<EnergyOrder, UUID> {
    Page<EnergyOrder> findByBuyerIdOrderByCreatedAtDesc(UUID buyerId, Pageable pageable);
    long countByBuyerIdAndStatusIn(UUID buyerId, List<EnergyOrder.Status> statuses);
}
