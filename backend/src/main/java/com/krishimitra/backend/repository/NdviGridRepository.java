package com.krishimitra.backend.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class NdviGridRepository {

    private final JdbcTemplate jdbcTemplate;

    public NdviGridRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void upsert(long farmId, LocalDate date, String sceneId, int cells,
                       String gridJson, int pixelsUsed) {
        jdbcTemplate.update(
                "INSERT INTO ndvi_grids (farm_id, observation_date, scene_id, cells, grid_json, pixels_used) "
                        + "VALUES (?, ?, ?, ?, ?, ?) "
                        + "ON DUPLICATE KEY UPDATE scene_id = VALUES(scene_id), cells = VALUES(cells), "
                        + "grid_json = VALUES(grid_json), pixels_used = VALUES(pixels_used), "
                        + "fetched_at = CURRENT_TIMESTAMP",
                farmId, date, sceneId, cells, gridJson, pixelsUsed);
    }

    public List<Map<String, Object>> findLatest(long farmId) {
        return jdbcTemplate.queryForList(
                "SELECT DATE_FORMAT(observation_date, '%Y-%m-%d') AS observationDate, scene_id AS sceneId, "
                        + "cells, CAST(grid_json AS CHAR) AS gridJson, pixels_used AS pixelsUsed "
                        + "FROM ndvi_grids WHERE farm_id = ? ORDER BY observation_date DESC LIMIT 1",
                farmId);
    }
}