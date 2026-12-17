package com.arnoldgym.config;

import com.arnoldgym.entity.Admin;
import com.arnoldgym.entity.GymSettings;
import com.arnoldgym.repository.AdminRepository;
import com.arnoldgym.repository.GymSettingsRepository;
import com.arnoldgym.service.BillingService;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

@Component
public class DataInitializer {

    private final AdminRepository adminRepository;
    private final GymSettingsRepository settingsRepository;
    private final PasswordEncoder passwordEncoder;
    private final BillingService billingService;

    public DataInitializer(
            AdminRepository adminRepository,
            GymSettingsRepository settingsRepository,
            PasswordEncoder passwordEncoder,
            BillingService billingService) {
        this.adminRepository = adminRepository;
        this.settingsRepository = settingsRepository;
        this.passwordEncoder = passwordEncoder;
        this.billingService = billingService;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void onApplicationReady() {
        if (adminRepository.count() == 0) {
            Admin admin = new Admin();
            admin.setUsername("admin");
            admin.setPasswordHash(passwordEncoder.encode("Admin@123"));
            adminRepository.save(admin);
        }

        if (!settingsRepository.existsById(1L)) {
            GymSettings settings = new GymSettings();
            settings.setId(1L);
            settings.setGymName("Arnold Strong Gym");
            settings.setAddress("Main Road, Fitness Hub");
            settings.setContactNumber("9876543210");
            settings.setDefaultMonthlyFee(new BigDecimal("1000.00"));
            settings.setDefaultTheme("DARK");
            settings.setDefaultDashboardFilter("CURRENT_MONTH");
            settingsRepository.save(settings);
        }

        billingService.runBillingForAllActiveMembers(LocalDate.now());
    }
}

