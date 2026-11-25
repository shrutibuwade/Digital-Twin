package com.krishimitra.backend.controller;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PathVariable;
import com.krishimitra.backend.dto.CreateFarmRequest;
import com.krishimitra.backend.repository.FarmRepository;
import com.krishimitra.backend.repository.UserRepository;
import com.krishimitra.backend.service.GeoService;

@RestController
@RequestMapping("/api/farms")
public class FarmController {

    private static final int MIN_CORNERS = 3;
    private static final int MAX_CORNERS = 500;

    private final FarmRepository farmRepository;
    private final UserRepository userRepository;
    private final GeoService geoService;

    public FarmController(FarmRepository farmRepository,
                          UserRepository userRepository,
                          GeoService geoService) {
        this.farmRepository = farmRepository;
        this.userRepository = userRepository;
        this.geoService = geoService;
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> create(@RequestBody CreateFarmRequest request,
                                                      Authentication authentication) {
        if (request.name() == null || request.name().isBlank() || request.name().length() > 100) {
            return ResponseEntity.badRequest().body(Map.of("error", "Farm name is required (max 100 characters)"));
        }
        List<List<Double>> corners = request.corners();
        if (corners == null || corners.size() < MIN_CORNERS || corners.size() > MAX_CORNERS
                || !corners.stream().allMatch(this::isValidPoint)) {
            return ResponseEntity.badRequest().body(Map.of("error", "A valid boundary with at least 3 corners is required"));
        }

        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Unknown user"));
        }

        double area = geoService.areaHectares(corners);
        if (area <= 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "The boundary has no area"));
        }

        String boundaryJson = corners.stream()
                .map(c -> "[" + c.get(0) + "," + c.get(1) + "]")
                .collect(Collectors.joining(",", "[", "]"));

        farmRepository.save(userId, request.name().trim(), boundaryJson, area,
                geoService.centroidLat(corners), geoService.centroidLon(corners));

        return ResponseEntity.status(201).body(Map.of(
                "message", "Farm saved",
                "areaHectares", Math.round(area * 10000.0) / 10000.0));
    }

        @GetMapping
    public ResponseEntity<?> list(Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Unknown user"));
        }
        return ResponseEntity.ok(farmRepository.findByUserId(userId));
    }

        @GetMapping("/{farmId}")
    public ResponseEntity<?> one(@PathVariable long farmId, Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Unknown user"));
        }
        List<Map<String, Object>> rows = farmRepository.findOne(farmId, userId);
        if (rows.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));
        }
        return ResponseEntity.ok(rows.get(0));
    }
    
    private boolean isValidPoint(List<Double> point) {
        return point != null && point.size() == 2
                && point.get(0) != null && point.get(1) != null
                && point.get(0) >= -90 && point.get(0) <= 90
                && point.get(1) >= -180 && point.get(1) <= 180;
    }
}