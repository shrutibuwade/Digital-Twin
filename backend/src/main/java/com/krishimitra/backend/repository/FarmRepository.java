package com.krishimitra.backend.repository;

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
}