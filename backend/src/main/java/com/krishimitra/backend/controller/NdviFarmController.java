package com.krishimitra.backend.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;


import com.krishimitra.backend.repository.FarmRepository;
import com.krishimitra.backend.repository.NdviRecordRepository;
import com.krishimitra.backend.repository.UserRepository;

@RestController
@RequestMapping("/api/farms/{farmId}/ndvi")
public class NdviFarmController {

    private static final Logger log = LoggerFactory.getLogger(NdviFarmController.class);
    private static final int AI_TIMEOUT_MS = 120000; // satellite reads can take a while

    private final FarmRepository farmRepository;
    private final UserRepository userRepository;
    private final NdviRecordRepository ndviRecordRepository;
    private final RestClient aiClient;

    public NdviFarmController(FarmRepository farmRepository, UserRepository userRepository,
                              NdviRecordRepository ndviRecordRepository) {
        this.farmRepository = farmRepository;
        this.userRepository = userRepository;
        this.ndviRecordRepository = ndviRecordRepository;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(AI_TIMEOUT_MS);
        this.aiClient = RestClient.builder()
                .baseUrl("http://127.0.0.1:8000")
                .requestFactory(factory)
                .build();
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(@PathVariable long farmId, Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Unknown user"));
        }
        List<Map<String, Object>> rows = farmRepository.findBoundary(farmId, userId);
        if (rows.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));
        }

        try {
                        List<List<Double>> corners = parseCorners((String) rows.get(0).get("boundary"));

            Map<String, Object> result = aiClient.post()
                    .uri("/ndvi/farm")
                    .body(Map.of("corners", corners))
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});

            if (result == null) {
                return ResponseEntity.status(503).body(Map.of("error", "Satellite service unavailable"));
            }
            if (!"ok".equals(result.get("status"))) {
                return ResponseEntity.ok(result); // e.g. no_clear_observation, shown honestly
            }

            ndviRecordRepository.upsert(farmId,
                    LocalDate.parse((String) result.get("observationDate")),
                    (String) result.get("sceneId"),
                    ((Number) result.get("sceneCloudPercent")).doubleValue(),
                    ((Number) result.get("pixelsInFarm")).intValue(),
                    ((Number) result.get("pixelsUsed")).intValue(),
                    ((Number) result.get("ndviMean")).doubleValue(),
                    ((Number) result.get("ndviMin")).doubleValue(),
                    ((Number) result.get("ndviMax")).doubleValue(),
                    ((Number) result.get("ndviStd")).doubleValue());
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            log.error("NDVI refresh failed: {}", e.getMessage());
            return ResponseEntity.status(503).body(Map.of("error", "Satellite service unavailable"));
        }
    }

        @SuppressWarnings("unchecked")
    @PostMapping("/backfill")
    public ResponseEntity<?> backfill(@PathVariable long farmId, Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Unknown user"));
        }
        List<Map<String, Object>> rows = farmRepository.findBoundary(farmId, userId);
        if (rows.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));
        }

        try {
            List<List<Double>> corners = parseCorners((String) rows.get(0).get("boundary"));

            Map<String, Object> result = aiClient.post()
                    .uri("/ndvi/farm/history")
                    .body(Map.of("corners", corners))
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});

            if (result == null || result.get("observations") == null) {
                return ResponseEntity.status(503).body(Map.of("error", "Satellite service unavailable"));
            }

            List<Map<String, Object>> observations = (List<Map<String, Object>>) result.get("observations");
            for (Map<String, Object> obs : observations) {
                ndviRecordRepository.upsert(farmId,
                        LocalDate.parse((String) obs.get("observationDate")),
                        (String) obs.get("sceneId"),
                        ((Number) obs.get("sceneCloudPercent")).doubleValue(),
                        ((Number) obs.get("pixelsInFarm")).intValue(),
                        ((Number) obs.get("pixelsUsed")).intValue(),
                        ((Number) obs.get("ndviMean")).doubleValue(),
                        ((Number) obs.get("ndviMin")).doubleValue(),
                        ((Number) obs.get("ndviMax")).doubleValue(),
                        ((Number) obs.get("ndviStd")).doubleValue());
            }
            return ResponseEntity.ok(Map.of("stored", observations.size()));
        } catch (Exception e) {
            log.error("NDVI backfill failed: {}", e.getMessage());
            return ResponseEntity.status(503).body(Map.of("error", "Satellite service unavailable"));
        }
    }

    @GetMapping
    public ResponseEntity<?> history(@PathVariable long farmId, Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Unknown user"));
        }
        if (!farmRepository.existsForUser(farmId, userId)) {
            return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));
        }
        return ResponseEntity.ok(ndviRecordRepository.findByFarm(farmId));
    }

        /** Parses text like [[21.86,78.49],[21.86,78.50]] into a list of [lat, lon] pairs. */
    private List<List<Double>> parseCorners(String text) {
        List<List<Double>> corners = new java.util.ArrayList<>();
        java.util.regex.Matcher m = java.util.regex.Pattern
                .compile("\\[\\s*(-?[0-9.]+)\\s*,\\s*(-?[0-9.]+)\\s*\\]")
                .matcher(text);
        while (m.find()) {
            corners.add(List.of(Double.parseDouble(m.group(1)), Double.parseDouble(m.group(2))));
        }
        if (corners.size() < 3) {
            throw new IllegalStateException("Stored boundary is invalid");
        }
        return corners;
    }
}