package com.prosumer.market.repository;

import com.prosumer.market.entity.EnergyListing;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public interface EnergyListingRepository extends JpaRepository<EnergyListing, UUID> {

    Page<EnergyListing> findBySellerIdOrderByCreatedAtDesc(UUID sellerId, Pageable pageable);

    Page<EnergyListing> findByStatusOrderByCreatedAtDesc(EnergyListing.Status status, Pageable pageable);

    Page<EnergyListing> findAllByOrderByCreatedAtDesc(Pageable pageable);

    /**
     * Finds all matchable listings: OPEN or PARTIALLY_MATCHED, with available amount > 0,
     * and pricePerKwh <= the buyer's maximum, ordered FIFO (createdAt ASC).
     */
    @Query("""
            SELECT l FROM EnergyListing l
            WHERE l.status IN ('OPEN', 'PARTIALLY_MATCHED')
              AND l.availableAmountKwh > 0
              AND l.pricePerKwh <= :maxPrice
            ORDER BY l.createdAt ASC
            """)
    List<EnergyListing> findMatchableListings(@Param("maxPrice") BigDecimal maxPrice);

    long countBySellerIdAndStatusIn(UUID sellerId, List<EnergyListing.Status> statuses);
}
