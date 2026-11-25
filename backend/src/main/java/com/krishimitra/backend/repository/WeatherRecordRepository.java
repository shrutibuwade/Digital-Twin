package com.krishimitra.backend.repository;

import java.time.LocalDate;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class WeatherRecordRepository {

    private final JdbcTemplate jdbcTemplate;

    public WeatherRecordRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void upsert(long farmId, LocalDate date, Double tempMax, Double tempMin,
                       Double precip, Double et0, boolean isForecast) {
        jdbcTemplate.update(
                "INSERT INTO weather_records (farm_id, record_date, temp_max_c, temp_min_c, precip_mm, et0_mm, is_forecast) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?) "
                        + "ON DUPLICATE KEY UPDATE temp_max_c = VALUES(temp_max_c), temp_min_c = VALUES(temp_min_c), "
                        + "precip_mm = VALUES(precip_mm), et0_mm = VALUES(et0_mm), "
                        + "is_forecast = VALUES(is_forecast), fetched_at = CURRENT_TIMESTAMP",
                farmId, date, tempMax, tempMin, precip, et0, isForecast);
    }
}