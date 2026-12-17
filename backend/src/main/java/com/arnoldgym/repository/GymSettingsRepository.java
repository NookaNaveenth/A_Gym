package com.arnoldgym.repository;

import com.arnoldgym.entity.GymSettings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GymSettingsRepository extends JpaRepository<GymSettings, Long> {
}

