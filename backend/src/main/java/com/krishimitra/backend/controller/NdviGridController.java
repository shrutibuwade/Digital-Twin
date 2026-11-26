package com.krishimitra.backend.controller;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

import com.krishimitra.backend.repository.FarmRepository;
import com.krishimitra.backend.repository.NdviGridRepository;
import com.krishimitra.backend.repository.UserRepository;

@RestController
@RequestMapping("/api/farms/{farmId}/ndvi/grid")
public class NdviGridController {

    private static final Logger log = LoggerFactory.getLogger(NdviGridController.class);

    private final FarmRepository farmRepository;
    private final UserRepository userRepository;
    private final NdviGridRepository gridRepository;
    private final RestClient aiClient;

    public NdviGridController(FarmRepository farmRepository, UserRepository userRepository,
                              NdviGridRepository gridRepository) {
        this.farmRepository = farmRepository;
        this.userRepository = userRepository;
        this.gridRepository = gridRepository;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(120000);
        this.aiClient = RestClient.builder().baseUrl("http://127.0.0.1:8000")
                .requestFactory(factory).build();
    }

    private List<List<Double>> parseCorners(String text) {
        List<List<Double>> corners = new ArrayList<>();
        Matcher m = Pattern.compile("\\[\\s*(-?[0-9.]+)\\s*,\\s*(-?[0-9.]+)\\s*\\]").matcher(text);
        while (m.find()) {
            corners.add(List.of(Double.parseDouble(m.group(1)), Double.parseDouble(m.group(2))));
        }
        if (corners.size() < 3) throw new IllegalStateException("Stored boundary is invalid");
        return corners;
    }

    private static String gridToJson(List<List<Object>> grid) {
        return grid.stream()
                .map(row -> row.stream()
                        .map(v -> v == null ? "null" : String.valueOf(((Number) v).doubleValue()))
                        .collect(Collectors.joining(",", "[", "]")))
                .collect(Collectors.joining(",", "[", "]"));
    }

    @SuppressWarnings("unchecked")
    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(@PathVariable long farmId, Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null) return ResponseEntity.status(401).body(Map.of("error", "Unknown user"));
        List<Map<String, Object>> rows = farmRepository.findBoundary(farmId, userId);
        if (rows.isEmpty()) return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));

        try {
            List<List<Double>> corners = parseCorners((String) rows.get(0).get("boundary"));
            Map<String, Object> result = aiClient.post().uri("/ndvi/farm/grid")
                    .body(Map.of("corners", corners)).retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});
            if (result == null) {
                return ResponseEntity.status(503).body(Map.of("error", "Satellite service unavailable"));
            }
            if (!"ok".equals(result.get("status"))) return ResponseEntity.ok(result);

            gridRepository.upsert(farmId, LocalDate.parse((String) result.get("observationDate")),
                    (String) result.get("sceneId"), ((Number) result.get("cells")).intValue(),
                    gridToJson((List<List<Object>>) result.get("grid")),
                    ((Number) result.get("pixelsUsed")).intValue());
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            log.error("NDVI grid refresh failed: {}", e.getMessage());
            return ResponseEntity.status(503).body(Map.of("error", "Satellite service unavailable"));
        }
    }

    @GetMapping
    public ResponseEntity<?> latest(@PathVariable long farmId, Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null || !farmRepository.existsForUser(farmId, userId)) {
            return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));
        }
        List<Map<String, Object>> rows = gridRepository.findLatest(farmId);
        return ResponseEntity.ok(rows.isEmpty() ? Map.of() : rows.get(0));
    }
}