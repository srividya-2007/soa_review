package com.prosumer.settlement.repository;

import com.prosumer.settlement.entity.LedgerEntry;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LedgerEntryRepository extends JpaRepository<LedgerEntry, UUID> {

    /** Returns the last entry by sequence number — needed to get previousHash. */
    Optional<LedgerEntry> findTopByOrderBySequenceNumberDesc();

    /** All entries in sequence order — used for full chain verification. */
    List<LedgerEntry> findAllByOrderBySequenceNumberAsc();

    Page<LedgerEntry> findAllByOrderBySequenceNumberDesc(Pageable pageable);
}
