package com.krishimitra.backend.controller;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.krishimitra.backend.dto.SimulationRequest;
import com.krishimitra.backend.repository.CropCycleRepository;
import com.krishimitra.backend.repository.FarmRepository;
import com.krishimitra.backend.repository.UserRepository;
import com.krishimitra.backend.repository.WeatherRecordRepository;
import com.krishimitra.backend.service.CropConfig;
import com.krishimitra.backend.service.CropStageService;
import com.krishimitra.backend.service.SimulationService;
import com.krishimitra.backend.service.SimulationService.Outcome;
import com.krishimitra.backend.service.SimulationService.Scenario;

@RestController
@RequestMapping("/api/farms/{farmId}/simulate")
public class SimulationController {

    private static final double MAX_TEMP_CHANGE = 10.0;
    private static final double MAX_IRRIGATION_MM = 200.0;

    private final UserRepository userRepository;
    private final FarmRepository farmRepository;
    private final CropCycleRepository cropCycleRepository;
    private final WeatherRecordRepository weatherRecordRepository;
    private final CropConfig cropConfig;
    private final CropStageService cropStageService;
    private final SimulationService simulationService;

    public SimulationController(UserRepository userRepository, FarmRepository farmRepository,
                                CropCycleRepository cropCycleRepository,
                                WeatherRecordRepository weatherRecordRepository,
                                CropConfig cropConfig, CropStageService cropStageService,
                                SimulationService simulationService) {
        this.userRepository = userRepository;
        this.farmRepository = farmRepository;
        this.cropCycleRepository = cropCycleRepository;
        this.weatherRecordRepository = weatherRecordRepository;
        this.cropConfig = cropConfig;
        this.cropStageService = cropStageService;
        this.simulationService = simulationService;
    }

    @PostMapping
    public ResponseEntity<?> simulate(@PathVariable long farmId,
                                      @RequestBody SimulationRequest request,
                                      Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null || !farmRepository.existsForUser(farmId, userId)) {
            return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));
        }

        double tempChange = request.tempChangeC() == null ? 0 : request.tempChangeC();
        double rainChange = request.rainChangePercent() == null ? 0 : request.rainChangePercent();
        double baselineIrrigation = request.baselineIrrigationMm() == null ? 0 : request.baselineIrrigationMm();
        double scenarioIrrigation = request.irrigationMm() == null ? baselineIrrigation : request.irrigationMm();

        if (Math.abs(tempChange) > MAX_TEMP_CHANGE || rainChange < -100 || rainChange > 300
                || baselineIrrigation < 0 || baselineIrrigation > MAX_IRRIGATION_MM
                || scenarioIrrigation < 0 || scenarioIrrigation > MAX_IRRIGATION_MM) {
            return ResponseEntity.badRequest().body(Map.of("error", "Input values are out of the allowed range"));
        }

        List<Map<String, Object>> crops = cropCycleRepository.findLatestByFarm(farmId);
        if (crops.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Add a crop to this farm first"));
        }
        Map<String, Object> cropRow = crops.get(0);
        CropConfig.Crop crop = cropConfig.find((String) cropRow.get("cropType")).orElseThrow();
        String stage = cropStageService.calculate(crop,
                LocalDate.parse((String) cropRow.get("sowingDate")), LocalDate.now()).stage();

        Map<String, Object> w = weatherRecordRepository.last7Days(farmId);
        if (w.get("days") == null || ((Number) w.get("days")).intValue() == 0
                || w.get("avgTmax") == null || w.get("et0") == null) {
            return ResponseEntity.status(409).body(Map.of(
                    "error", "No stored weather yet. Open the farm page once to load weather."));
        }
        double avgTmax = ((Number) w.get("avgTmax")).doubleValue();
        double et0 = ((Number) w.get("et0")).doubleValue();
        double rain = w.get("rain") == null ? 0 : ((Number) w.get("rain")).doubleValue();

        Outcome baseline = simulationService.run(
                new Scenario(stage, et0, rain, baselineIrrigation, avgTmax));
        Outcome scenario = simulationService.run(
                new Scenario(stage, et0, rain * (1 + rainChange / 100.0), scenarioIrrigation, avgTmax + tempChange));

        double changePercent = baseline.relativeYield() > 0
                ? (scenario.relativeYield() / baseline.relativeYield() - 1.0) * 100.0
                : 0.0;

        Map<String, Object> inputs = new LinkedHashMap<>();
        inputs.put("stage", stage);
        inputs.put("windowDays", ((Number) w.get("days")).intValue());
        inputs.put("avgTmaxC", avgTmax);
        inputs.put("rain7Mm", rain);
        inputs.put("et0Sum7Mm", et0);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("inputs", inputs);
        response.put("baseline", baseline);
        response.put("scenario", scenario);
        response.put("yieldChangePercent", Math.round(changePercent * 10.0) / 10.0);
        response.put("note", "Simplified FAO-56/FAO-33 style model with assumed parameters. "
                + "Relative index (1.00 = no loss), not tonnes per hectare.");
        return ResponseEntity.ok(response);
    }
}