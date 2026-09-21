package com.prosumer.prosumerservice.repository;

import com.prosumer.prosumerservice.entity.ProsumerProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface ProsumerProfileRepository extends JpaRepository<ProsumerProfile, UUID> {
    Optional<ProsumerProfile> findByUserId(UUID userId);
    boolean existsByUserId(UUID userId);
}
