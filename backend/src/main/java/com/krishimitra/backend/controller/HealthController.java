package com.krishimitra.backend.controller;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.krishimitra.backend.repository.CropCycleRepository;
import com.krishimitra.backend.repository.FarmRepository;
import com.krishimitra.backend.repository.NdviRecordRepository;
import com.krishimitra.backend.repository.UserRepository;
import com.krishimitra.backend.repository.WeatherRecordRepository;
import com.krishimitra.backend.service.CropConfig;
import com.krishimitra.backend.service.CropStageService;
import com.krishimitra.backend.service.HealthScoreService;
import com.krishimitra.backend.service.HealthScoreService.HealthInput;

@RestController
@RequestMapping("/api/farms/{farmId}/health")
public class HealthController {

    private final UserRepository userRepository;
    private final FarmRepository farmRepository;
    private final CropCycleRepository cropCycleRepository;
    private final NdviRecordRepository ndviRecordRepository;
    private final WeatherRecordRepository weatherRecordRepository;
    private final CropConfig cropConfig;
    private final CropStageService cropStageService;
    private final HealthScoreService healthScoreService;

    public HealthController(UserRepository userRepository, FarmRepository farmRepository,
                            CropCycleRepository cropCycleRepository,
                            NdviRecordRepository ndviRecordRepository,
                            WeatherRecordRepository weatherRecordRepository,
                            CropConfig cropConfig, CropStageService cropStageService,
                            HealthScoreService healthScoreService) {
        this.userRepository = userRepository;
        this.farmRepository = farmRepository;
        this.cropCycleRepository = cropCycleRepository;
        this.ndviRecordRepository = ndviRecordRepository;
        this.weatherRecordRepository = weatherRecordRepository;
        this.cropConfig = cropConfig;
        this.cropStageService = cropStageService;
        this.healthScoreService = healthScoreService;
    }

    @GetMapping
    public ResponseEntity<?> get(@PathVariable long farmId, Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null || !farmRepository.existsForUser(farmId, userId)) {
            return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));
        }

        List<Map<String, Object>> crops = cropCycleRepository.findLatestByFarm(farmId);
        if (crops.isEmpty()) {
            return ResponseEntity.ok(Map.of("category", "No crop set",
                    "note", "Add a crop to this farm to get a health score."));
        }
        Map<String, Object> cropRow = crops.get(0);
        CropConfig.Crop crop = cropConfig.find((String) cropRow.get("cropType")).orElseThrow();
        var state = cropStageService.calculate(crop,
                LocalDate.parse((String) cropRow.get("sowingDate")), LocalDate.now());

        List<Map<String, Object>> ndvi = ndviRecordRepository.findLatestTwo(farmId);
        Double latest = ndvi.size() > 0 ? ((Number) ndvi.get(0).get("ndviMean")).doubleValue() : null;
        Double earlier = ndvi.size() > 1 ? ((Number) ndvi.get(1).get("ndviMean")).doubleValue() : null;

        Map<String, Object> w = weatherRecordRepository.last7Days(farmId);
        boolean haveWeather = w.get("days") != null && ((Number) w.get("days")).intValue() > 0;
        Double avgTmax = haveWeather && w.get("avgTmax") != null ? ((Number) w.get("avgTmax")).doubleValue() : null;
        Double rain = haveWeather && w.get("rain") != null ? ((Number) w.get("rain")).doubleValue() : null;
        Double et0 = haveWeather && w.get("et0") != null ? ((Number) w.get("et0")).doubleValue() : null;

        boolean irrigated = !"rainfed".equals(cropRow.get("irrigationType"));
        var result = healthScoreService.calculate(
                new HealthInput(state.stage(), latest, earlier, avgTmax, rain, et0, irrigated));

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("score", result.score());
        response.put("category", result.category());
        response.put("stage", state.stage());
        response.put("factors", result.factors());
        response.put("note", result.note());
        return ResponseEntity.ok(response);
    }
}