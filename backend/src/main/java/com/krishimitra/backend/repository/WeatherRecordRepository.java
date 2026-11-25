package com.krishimitra.backend.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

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
        /** Sums and averages over the last 7 non-forecast days. */
    public Map<String, Object> last7Days(long farmId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT AVG(temp_max_c) AS avgTmax, SUM(precip_mm) AS rain, SUM(et0_mm) AS et0, COUNT(*) AS days "
                        + "FROM (SELECT * FROM weather_records WHERE farm_id = ? AND is_forecast = FALSE "
                        + "ORDER BY record_date DESC LIMIT 7) t",
                farmId);
        return rows.get(0);
    }
}