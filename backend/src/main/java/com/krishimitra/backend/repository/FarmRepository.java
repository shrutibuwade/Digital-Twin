package com.krishimitra.backend.repository;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class FarmRepository {

    private final JdbcTemplate jdbcTemplate;

    public FarmRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void save(long userId, String name, String boundaryJson,
                     double areaHectares, double centroidLat, double centroidLon) {
        jdbcTemplate.update(
                "INSERT INTO farms (user_id, name, boundary_geojson, area_hectares, centroid_lat, centroid_lon) "
                        + "VALUES (?, ?, ?, ?, ?, ?)",
                userId, name, boundaryJson, areaHectares, centroidLat, centroidLon);
    }

    public List<Map<String, Object>> findByUserId(long userId) {
        return jdbcTemplate.queryForList(
                "SELECT id, name, area_hectares AS areaHectares, "
                        + "centroid_lat AS centroidLat, centroid_lon AS centroidLon "
                        + "FROM farms WHERE user_id = ? ORDER BY created_at DESC",
                userId);
    }
        public boolean existsForUser(long farmId, long userId) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM farms WHERE id = ? AND user_id = ?",
                Integer.class, farmId, userId);
        return count != null && count > 0;
    }
        public List<Map<String, Object>> findCentroid(long farmId, long userId) {
        return jdbcTemplate.queryForList(
                "SELECT centroid_lat AS lat, centroid_lon AS lon FROM farms WHERE id = ? AND user_id = ?",
                farmId, userId);
    }

        public List<Map<String, Object>> findBoundary(long farmId, long userId) {
        return jdbcTemplate.queryForList(
                "SELECT CAST(boundary_geojson AS CHAR) AS boundary FROM farms WHERE id = ? AND user_id = ?",
                farmId, userId);
    }

        public List<Map<String, Object>> findOne(long farmId, long userId) {
        return jdbcTemplate.queryForList(
                "SELECT id, name, area_hectares AS areaHectares, "
                        + "centroid_lat AS centroidLat, centroid_lon AS centroidLon, "
                        + "CAST(boundary_geojson AS CHAR) AS boundary "
                        + "FROM farms WHERE id = ? AND user_id = ?",
                farmId, userId);
    }
}