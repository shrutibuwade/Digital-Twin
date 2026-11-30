package com.krishimitra.backend.repository;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ProfileRepository {

    private final JdbcTemplate jdbcTemplate;

    public ProfileRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Map<String, Object> find(long userId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT u.full_name AS fullName, u.email AS email, p.phone, p.village, p.tehsil, "
                        + "p.district, p.state, p.pin_code AS pinCode, COALESCE(p.language, 'en') AS language, "
                        + "p.experience_years AS experienceYears, p.soil_types AS soilTypes, "
                        + "p.irrigation_options AS irrigationOptions "
                        + "FROM users u LEFT JOIN farmer_profiles p ON p.user_id = u.id WHERE u.id = ?",
                userId);
        return rows.isEmpty() ? null : rows.get(0);
    }

    public void updateName(long userId, String fullName) {
        jdbcTemplate.update("UPDATE users SET full_name = ? WHERE id = ?", fullName, userId);
    }

    public void upsert(long userId, String phone, String village, String tehsil, String district,
                       String state, String pinCode, String language, Integer experienceYears,
                       String soilTypes, String irrigationOptions) {
        jdbcTemplate.update(
                "INSERT INTO farmer_profiles (user_id, phone, village, tehsil, district, state, pin_code, "
                        + "language, experience_years, soil_types, irrigation_options) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) "
                        + "ON DUPLICATE KEY UPDATE phone = VALUES(phone), village = VALUES(village), "
                        + "tehsil = VALUES(tehsil), district = VALUES(district), state = VALUES(state), "
                        + "pin_code = VALUES(pin_code), language = VALUES(language), "
                        + "experience_years = VALUES(experience_years), soil_types = VALUES(soil_types), "
                        + "irrigation_options = VALUES(irrigation_options)",
                userId, phone, village, tehsil, district, state, pinCode, language,
                experienceYears, soilTypes, irrigationOptions);
    }
}