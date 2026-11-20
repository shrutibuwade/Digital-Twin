package com.krishimitra.backend.controller;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

@RestController
@RequestMapping("/api")
public class StatusController {

    private static final String AI_SERVICE_URL = "http://127.0.0.1:8000";

    private final RestClient restClient = RestClient.create(AI_SERVICE_URL);
    private final JdbcTemplate jdbcTemplate;

    public StatusController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/status")
    public Map<String, String> status() {
        return Map.of(
                "service", "krishimitra-backend",
                "status", "UP");
    }

    @GetMapping("/system")
    public Map<String, Object> system() {
        Map<String, Object> report = new LinkedHashMap<>();
        report.put("backend", "UP");

        try {
            Map<?, ?> aiHealth = restClient.get()
                    .uri("/health")
                    .retrieve()
                    .body(Map.class);
            report.put("aiService", aiHealth);
        } catch (Exception e) {
            report.put("aiService", "DOWN");
        }

        try {
            jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            report.put("database", "UP");
        } catch (Exception e) {
            report.put("database", "DOWN");
        }

        return report;
    }
}