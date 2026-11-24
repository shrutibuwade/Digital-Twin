package com.krishimitra.backend.repository;

import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class UserRepository {

    private final JdbcTemplate jdbcTemplate;

    public UserRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public boolean emailExists(String email) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM users WHERE email = ?",
                Integer.class,
                email);
        return count != null && count > 0;
    }

    public void save(String fullName, String email, String passwordHash) {
        jdbcTemplate.update(
                "INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)",
                fullName, email, passwordHash);
    }

    public String findPasswordHashByEmail(String email) {
        List<String> hashes = jdbcTemplate.queryForList(
                "SELECT password_hash FROM users WHERE email = ?",
                String.class,
                email);
        return hashes.isEmpty() ? null : hashes.get(0);
    }

    public Long findIdByEmail(String email) {
        List<Long> ids = jdbcTemplate.queryForList(
                "SELECT id FROM users WHERE email = ?",
                Long.class,
                email);
        return ids.isEmpty() ? null : ids.get(0);
    }
}