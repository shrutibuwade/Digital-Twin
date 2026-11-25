package com.krishimitra.backend.controller;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.Set;

import java.util.LinkedHashMap;

import com.krishimitra.backend.service.CropStageService;
import com.krishimitra.backend.service.CropStageService.CropState;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.krishimitra.backend.dto.CropRequest;
import com.krishimitra.backend.repository.CropCycleRepository;
import com.krishimitra.backend.repository.FarmRepository;
import com.krishimitra.backend.repository.UserRepository;
import com.krishimitra.backend.service.CropConfig;

@RestController
@RequestMapping("/api/farms/{farmId}/crop")
public class CropController {

    private static final Set<String> SOILS = Set.of("loamy", "black_cotton", "clay", "sandy", "red");
    private static final Set<String> IRRIGATION = Set.of("canal", "borewell", "drip", "rainfed");

    private final CropConfig cropConfig;
    private final CropCycleRepository cropCycleRepository;
    private final FarmRepository farmRepository;
    private final UserRepository userRepository;
    private final CropStageService cropStageService;

        public CropController(CropConfig cropConfig, CropCycleRepository cropCycleRepository,
                          FarmRepository farmRepository, UserRepository userRepository,
                          CropStageService cropStageService) {
        this.cropConfig = cropConfig;
        this.cropCycleRepository = cropCycleRepository;
        this.farmRepository = farmRepository;
        this.userRepository = userRepository;
        this.cropStageService = cropStageService;
    }

    private boolean ownsFarm(long farmId, Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        return userId != null && farmRepository.existsForUser(farmId, userId);
    }

    @PostMapping
    public ResponseEntity<Map<String, String>> set(@PathVariable long farmId,
                                                   @RequestBody CropRequest request,
                                                   Authentication authentication) {
        if (!ownsFarm(farmId, authentication)) {
            return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));
        }
        if (cropConfig.find(request.cropType()).isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Unknown crop"));
        }
        if (request.soilType() == null || !SOILS.contains(request.soilType())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Unknown soil type"));
        }
        if (request.irrigationType() == null || !IRRIGATION.contains(request.irrigationType())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Unknown irrigation type"));
        }
        LocalDate sowingDate;
        try {
            sowingDate = LocalDate.parse(request.sowingDate());
        } catch (DateTimeParseException | NullPointerException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Sowing date must look like 2026-11-15"));
        }
        if (sowingDate.isAfter(LocalDate.now()) || sowingDate.isBefore(LocalDate.now().minusYears(2))) {
            return ResponseEntity.badRequest().body(Map.of("error", "Sowing date must be in the past 2 years"));
        }

        cropCycleRepository.save(farmId, request.cropType().toLowerCase(), sowingDate,
                request.soilType(), request.irrigationType());
        return ResponseEntity.status(201).body(Map.of("message", "Crop saved"));
    }

        @GetMapping
    public ResponseEntity<?> get(@PathVariable long farmId, Authentication authentication) {
        if (!ownsFarm(farmId, authentication)) {
            return ResponseEntity.status(404).body(Map.of("error", "Farm not found"));
        }
        List<Map<String, Object>> rows = cropCycleRepository.findLatestByFarm(farmId);
        if (rows.isEmpty()) {
            return ResponseEntity.ok(Map.of());
        }

        Map<String, Object> row = rows.get(0);
        Map<String, Object> response = new LinkedHashMap<>(row);

        CropConfig.Crop crop = cropConfig.find((String) row.get("cropType")).orElse(null);
        if (crop != null) {
            CropState state = cropStageService.calculate(
                    crop, LocalDate.parse((String) row.get("sowingDate")), LocalDate.now());
            response.put("cropName", crop.displayName());
            response.put("ageDays", state.ageDays());
            response.put("stage", state.stage());
            response.put("dayInStage", state.dayInStage());
            response.put("stageLengthDays", state.stageLengthDays());
            response.put("expectedHarvestDate", state.expectedHarvestDate().toString());
            response.put("pastMaturity", state.pastMaturity());
            response.put("note", "Simplified model using typical stage lengths");
        }
        return ResponseEntity.ok(response);
    }
}