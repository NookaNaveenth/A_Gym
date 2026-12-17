package com.arnoldgym.service;

import com.arnoldgym.dto.ChangePasswordRequest;
import com.arnoldgym.dto.SettingsResponse;
import com.arnoldgym.dto.UpdateSettingsRequest;
import com.arnoldgym.entity.Admin;
import com.arnoldgym.entity.GymMember;
import com.arnoldgym.entity.GymSettings;
import com.arnoldgym.exception.BusinessRuleException;
import com.arnoldgym.exception.ResourceNotFoundException;
import com.arnoldgym.repository.AdminRepository;
import com.arnoldgym.repository.GymMemberRepository;
import com.arnoldgym.repository.GymSettingsRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SettingsService {

    private final GymSettingsRepository settingsRepository;
    private final GymMemberRepository memberRepository;
    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    public SettingsService(
            GymSettingsRepository settingsRepository,
            GymMemberRepository memberRepository,
            AdminRepository adminRepository,
            PasswordEncoder passwordEncoder,
            AuditLogService auditLogService) {
        this.settingsRepository = settingsRepository;
        this.memberRepository = memberRepository;
        this.adminRepository = adminRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
    }

    @Transactional
    public GymSettings getOrCreateSettingsEntity() {
        return settingsRepository.findById(1L).orElseGet(() -> {
            GymSettings s = new GymSettings();
            s.setId(1L);
            s.setGymName("Arnold Strong Gym");
            s.setAddress("Main Road, Fitness Hub");
            s.setContactNumber("9876543210");
            s.setDefaultMonthlyFee(new BigDecimal("1000.00"));
            s.setDefaultTheme("DARK");
            s.setDefaultDashboardFilter("CURRENT_MONTH");
            return settingsRepository.save(s);
        });
    }

    @Transactional
    public SettingsResponse getSettings() {
        GymSettings s = getOrCreateSettingsEntity();
        return toResponse(s);
    }

    @Transactional
    public SettingsResponse updateSettings(UpdateSettingsRequest request) {
        GymSettings settings = getOrCreateSettingsEntity();
        Map<String, Object> oldSnapshot = snapshot(settings);
        BigDecimal oldDefaultFee = settings.getDefaultMonthlyFee();

        settings.setGymName(request.gymName().trim());
        settings.setAddress(request.address() != null ? request.address().trim() : null);
        settings.setContactNumber(request.contactNumber() != null ? request.contactNumber().trim() : null);
        settings.setDefaultMonthlyFee(request.defaultMonthlyFee());
        if (request.defaultTheme() != null && !request.defaultTheme().isBlank()) {
            settings.setDefaultTheme(request.defaultTheme().trim().toUpperCase());
        }
        if (request.defaultDashboardFilter() != null && !request.defaultDashboardFilter().isBlank()) {
            settings.setDefaultDashboardFilter(request.defaultDashboardFilter().trim().toUpperCase());
        }

        settings = settingsRepository.save(settings);

        // Apply default fee changes to future auto-generated installments for members on the previous default fee.
        // Existing installments (PAID or UNPAID) strictly retain their original snapshotted amount.
        if (oldDefaultFee != null && oldDefaultFee.compareTo(request.defaultMonthlyFee()) != 0) {
            List<GymMember> members = memberRepository.findAll();
            for (GymMember member : members) {
                if (member.getMonthlyFee() != null && member.getMonthlyFee().compareTo(oldDefaultFee) == 0) {
                    member.setMonthlyFee(request.defaultMonthlyFee());
                    memberRepository.save(member);
                }
            }
            auditLogService.log(
                    "SETTINGS",
                    settings.getId(),
                    "FEE_CHANGED",
                    "Default monthly fee updated for future members and future installments only",
                    Map.of("defaultMonthlyFee", oldDefaultFee),
                    Map.of("defaultMonthlyFee", request.defaultMonthlyFee())
            );
        }

        auditLogService.log("SETTINGS", settings.getId(), "UPDATE", null, oldSnapshot, snapshot(settings));
        return toResponse(settings);
    }

    @Transactional
    public void changePassword(String username, ChangePasswordRequest request) {
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new BusinessRuleException("New password and confirm password do not match");
        }
        Admin admin = adminRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("Admin user not found"));

        if (!passwordEncoder.matches(request.currentPassword(), admin.getPasswordHash())) {
            throw new BusinessRuleException("Current password is incorrect");
        }

        admin.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        adminRepository.save(admin);

        auditLogService.log("ADMIN", admin.getId(), "PASSWORD_CHANGED", "Admin password updated", null, null);
    }

    private SettingsResponse toResponse(GymSettings s) {
        return new SettingsResponse(
                s.getId(),
                s.getGymName(),
                s.getAddress(),
                s.getContactNumber(),
                s.getDefaultMonthlyFee(),
                s.getDefaultTheme(),
                s.getDefaultDashboardFilter()
        );
    }

    private Map<String, Object> snapshot(GymSettings s) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("gymName", s.getGymName());
        map.put("address", s.getAddress());
        map.put("contactNumber", s.getContactNumber());
        map.put("defaultMonthlyFee", s.getDefaultMonthlyFee());
        map.put("defaultTheme", s.getDefaultTheme());
        map.put("defaultDashboardFilter", s.getDefaultDashboardFilter());
        return map;
    }
}
