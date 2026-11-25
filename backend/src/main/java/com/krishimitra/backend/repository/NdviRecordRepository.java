package com.krishimitra.backend.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class NdviRecordRepository {

    private final JdbcTemplate jdbcTemplate;

    public NdviRecordRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void upsert(long farmId, LocalDate date, String sceneId, Double cloudPct,
                       int pixelsInFarm, int pixelsUsed,
                       double mean, double min, double max, double std) {
        jdbcTemplate.update(
                "INSERT INTO ndvi_records (farm_id, observation_date, scene_id, scene_cloud_pct, "
                        + "pixels_in_farm, pixels_used, ndvi_mean, ndvi_min, ndvi_max, ndvi_std) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) "
                        + "ON DUPLICATE KEY UPDATE scene_id = VALUES(scene_id), "
                        + "scene_cloud_pct = VALUES(scene_cloud_pct), pixels_in_farm = VALUES(pixels_in_farm), "
                        + "pixels_used = VALUES(pixels_used), ndvi_mean = VALUES(ndvi_mean), "
                        + "ndvi_min = VALUES(ndvi_min), ndvi_max = VALUES(ndvi_max), "
                        + "ndvi_std = VALUES(ndvi_std), fetched_at = CURRENT_TIMESTAMP",
                farmId, date, sceneId, cloudPct, pixelsInFarm, pixelsUsed, mean, min, max, std);
    }

    public List<Map<String, Object>> findByFarm(long farmId) {
        return jdbcTemplate.queryForList(
                "SELECT DATE_FORMAT(observation_date, '%Y-%m-%d') AS observationDate, scene_id AS sceneId, "
                        + "scene_cloud_pct AS sceneCloudPct, pixels_in_farm AS pixelsInFarm, "
                        + "pixels_used AS pixelsUsed, ndvi_mean AS ndviMean, ndvi_min AS ndviMin, "
                        + "ndvi_max AS ndviMax, ndvi_std AS ndviStd, source "
                        + "FROM ndvi_records WHERE farm_id = ? ORDER BY observation_date",
                farmId);
    }
        /** Latest two observations, newest first. */
    public List<Map<String, Object>> findLatestTwo(long farmId) {
        return jdbcTemplate.queryForList(
                "SELECT DATE_FORMAT(observation_date, '%Y-%m-%d') AS observationDate, ndvi_mean AS ndviMean "
                        + "FROM ndvi_records WHERE farm_id = ? ORDER BY observation_date DESC LIMIT 2",
                farmId);
    }
}