package com.krishimitra.backend.controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.krishimitra.backend.integration.OpenMeteoClient;
import com.krishimitra.backend.repository.FarmRepository;
import com.krishimitra.backend.repository.UserRepository;

@RestController
@RequestMapping("/api/farms/{farmId}/weather")
public class WeatherController {

    private final OpenMeteoClient openMeteoClient;
    private final FarmRepository farmRepository;
    private final UserRepository userRepository;

    public WeatherController(OpenMeteoClient openMeteoClient,
                             FarmRepository farmRepository,
                             UserRepository userRepository) {
        this.openMeteoClient = openMeteoClient;
        this.farmRepository = farmRepository;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<?> get(@PathVariable long farmId, Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Unknown user"));
        }
        List<Map<String, Object>> rows = farmRepository.findCentroid(farmId, userId);
        if (rows.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));
        }

        double lat = ((Number) rows.get(0).get("lat")).doubleValue();
        double lon = ((Number) rows.get(0).get("lon")).doubleValue();

        Map<String, Object> data = openMeteoClient.fetch(lat, lon);
        if (data == null) {
            return ResponseEntity.status(503).body(Map.of("error", "Weather service unavailable"));
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("source", "Open-Meteo");
        response.put("latitude", lat);
        response.put("longitude", lon);
        response.put("current", data.get("current"));
        response.put("currentUnits", data.get("current_units"));
        response.put("daily", data.get("daily"));
        response.put("dailyUnits", data.get("daily_units"));
        response.put("note", "Past days are observed/analysed values; the last 3 days include forecast values.");
        return ResponseEntity.ok(response);
    }
}