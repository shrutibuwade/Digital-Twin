package com.krishimitra.backend.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;

/**
 * Prototype, rule-based crop health score. The reference values below are
 * assumptions, not calibrated agronomic standards.
 */
@Service
public class HealthScoreService {

    public record HealthInput(String stage, Double latestNdvi, Double earlierNdvi,
                              Double avgTmax7, Double rain7, Double et0Sum7, boolean irrigated) {}

    public record Factor(String name, double weight, Double earned, String explanation) {}

    public record HealthResult(Integer score, String category, List<Factor> factors, String note) {}

    private static final double W_LEVEL = 35, W_TREND = 25, W_TEMP = 20, W_WATER = 20;
    private static final double DEFAULT_EXPECTED_NDVI = 0.50;
    private static final Map<String, Double> EXPECTED_NDVI = Map.of(
            "Germination", 0.30, "Vegetative", 0.60, "Flowering", 0.75,
            "Grain filling", 0.65, "Pod filling", 0.65, "Boll development", 0.65,
            "Maturity", 0.40);

    public HealthResult calculate(HealthInput in) {
        List<Factor> factors = new ArrayList<>();
        factors.add(levelFactor(in));
        factors.add(trendFactor(in));
        factors.add(temperatureFactor(in));
        factors.add(waterFactor(in));

        double available = 0, earned = 0;
        for (Factor f : factors) {
            if (f.earned() != null) {
                available += f.weight();
                earned += f.earned();
            }
        }
        String note = "Prototype heuristic with assumed reference values, not a calibrated model.";
        if (available == 0) {
            return new HealthResult(null, "Insufficient data", factors, note);
        }
        int score = (int) Math.round(earned / available * 100.0);
        String category = score >= 75 ? "Healthy" : score >= 50 ? "Moderate" : "Stressed";
        return new HealthResult(score, category, factors, note);
    }

    private Factor levelFactor(HealthInput in) {
        if (in.latestNdvi() == null) {
            return new Factor("NDVI level", W_LEVEL, null, "No satellite observation yet");
        }
        double expected = EXPECTED_NDVI.getOrDefault(in.stage(), DEFAULT_EXPECTED_NDVI);
        double ratio = clamp(in.latestNdvi() / expected);
        return new Factor("NDVI level", W_LEVEL, W_LEVEL * ratio,
                String.format("NDVI %.2f vs typical %.2f for %s", in.latestNdvi(), expected, in.stage()));
    }

    private Factor trendFactor(HealthInput in) {
        if ("Maturity".equals(in.stage())) {
            return new Factor("NDVI trend", W_TREND, null, "Decline is normal at maturity, so not scored");
        }
        if (in.latestNdvi() == null || in.earlierNdvi() == null) {
            return new Factor("NDVI trend", W_TREND, null, "Needs at least two observations");
        }
        double change = in.latestNdvi() - in.earlierNdvi();
        double ratio = clamp(1.0 + change / 0.15);
        return new Factor("NDVI trend", W_TREND, W_TREND * ratio,
                String.format("NDVI changed by %+.2f since the earlier observation", change));
    }

    private Factor temperatureFactor(HealthInput in) {
        if (in.avgTmax7() == null) {
            return new Factor("Temperature", W_TEMP, null, "No temperature data");
        }
        double ratio = clamp((38.0 - in.avgTmax7()) / 8.0);
        return new Factor("Temperature", W_TEMP, W_TEMP * ratio,
                String.format("Average daily maximum of the last 7 days: %.1f C", in.avgTmax7()));
    }

    private Factor waterFactor(HealthInput in) {
        if (in.irrigated()) {
            return new Factor("Water", W_WATER, null, "Irrigated farm: water applied is unknown, so not scored");
        }
        if (in.rain7() == null || in.et0Sum7() == null || in.et0Sum7() <= 0) {
            return new Factor("Water", W_WATER, null, "No rain or ET0 data");
        }
        double ratio = clamp(in.rain7() / in.et0Sum7());
        return new Factor("Water", W_WATER, W_WATER * ratio,
                String.format("Rain %.1f mm vs ET0 %.1f mm over 7 days (rainfed)", in.rain7(), in.et0Sum7()));
    }

    private static double clamp(double value) {
        return Math.max(0.0, Math.min(1.0, value));
    }
}