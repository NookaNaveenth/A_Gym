package com.arnoldgym.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class BackupService {

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public BackupService(JdbcTemplate jdbcTemplate, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper.copy().enable(SerializationFeature.INDENT_OUTPUT);
    }

    @Transactional(readOnly = true)
    public byte[] generatePortableBackup() {
        Map<String, Object> backup = new LinkedHashMap<>();
        backup.put("application", "Arnold Strong Gym Management System");
        backup.put("exportedAt", Instant.now().toString());
        backup.put("schemaTables", List.of(
                "admin",
                "gym_settings",
                "gym_members",
                "membership_installments",
                "payments",
                "audit_logs"
        ));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("admin", queryTable("SELECT id, username, updated_at FROM admin ORDER BY id"));
        data.put("gym_settings", queryTable("SELECT * FROM gym_settings ORDER BY id"));
        data.put("gym_members", queryTable("SELECT * FROM gym_members ORDER BY id"));
        data.put("membership_installments", queryTable("SELECT * FROM membership_installments ORDER BY id"));
        data.put("payments", queryTable("SELECT * FROM payments ORDER BY id"));
        data.put("audit_logs", queryTable("SELECT * FROM audit_logs ORDER BY id"));
        backup.put("tables", data);

        try {
            return objectMapper.writeValueAsString(backup).getBytes(StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize database backup", e);
        }
    }

    private List<Map<String, Object>> queryTable(String sql) {
        return jdbcTemplate.queryForList(sql);
    }
}

