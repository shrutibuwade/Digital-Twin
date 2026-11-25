package com.krishimitra.backend.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class CropCycleRepository {

    private final JdbcTemplate jdbcTemplate;

    public CropCycleRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void save(long farmId, String cropType, LocalDate sowingDate,
                     String soilType, String irrigationType) {
        jdbcTemplate.update(
                "INSERT INTO crop_cycles (farm_id, crop_type, sowing_date, soil_type, irrigation_type) "
                        + "VALUES (?, ?, ?, ?, ?)",
                farmId, cropType, sowingDate, soilType, irrigationType);
    }

    public List<Map<String, Object>> findLatestByFarm(long farmId) {
        return jdbcTemplate.queryForList(
                "SELECT crop_type AS cropType, DATE_FORMAT(sowing_date, '%Y-%m-%d') AS sowingDate, "
                        + "soil_type AS soilType, irrigation_type AS irrigationType "
                        + "FROM crop_cycles WHERE farm_id = ? ORDER BY id DESC LIMIT 1",
                farmId);
    }
}