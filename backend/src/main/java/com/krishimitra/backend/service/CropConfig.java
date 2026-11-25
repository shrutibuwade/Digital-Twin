package com.krishimitra.backend.service;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Component;

/**
 * Simplified crop calendar. Stage lengths are TYPICAL values in days and
 * vary with variety, sowing date, weather and region. This is a prototype
 * model, not an agronomic guarantee.
 */
@Component
public class CropConfig {

    public record Stage(String name, int lengthDays) {}

    public record Crop(String key, String displayName, List<Stage> stages) {
        public int totalDays() {
            return stages.stream().mapToInt(Stage::lengthDays).sum();
        }
    }

    private static final Map<String, Crop> CROPS = Map.of(
            "wheat", new Crop("wheat", "Wheat", List.of(
                    new Stage("Germination", 15),
                    new Stage("Vegetative", 40),
                    new Stage("Flowering", 25),
                    new Stage("Grain filling", 30),
                    new Stage("Maturity", 15))),
            "gram", new Crop("gram", "Gram (Chickpea)", List.of(
                    new Stage("Germination", 10),
                    new Stage("Vegetative", 35),
                    new Stage("Flowering", 25),
                    new Stage("Pod filling", 30),
                    new Stage("Maturity", 15))),
            "soybean", new Crop("soybean", "Soybean", List.of(
                    new Stage("Germination", 8),
                    new Stage("Vegetative", 30),
                    new Stage("Flowering", 20),
                    new Stage("Pod filling", 30),
                    new Stage("Maturity", 15))),
            "maize", new Crop("maize", "Maize", List.of(
                    new Stage("Germination", 10),
                    new Stage("Vegetative", 40),
                    new Stage("Flowering", 20),
                    new Stage("Grain filling", 35),
                    new Stage("Maturity", 15))),
            "cotton", new Crop("cotton", "Cotton", List.of(
                    new Stage("Germination", 12),
                    new Stage("Vegetative", 55),
                    new Stage("Flowering", 45),
                    new Stage("Boll development", 55),
                    new Stage("Maturity", 20))));

    public Optional<Crop> find(String key) {
        return Optional.ofNullable(key == null ? null : CROPS.get(key.toLowerCase()));
    }

    public List<Crop> all() {
        return CROPS.values().stream()
                .sorted((a, b) -> a.displayName().compareTo(b.displayName()))
                .toList();
    }
}