package com.krishimitra.backend.service;

import java.util.Map;

import org.springframework.stereotype.Service;

/**
 * Simplified what-if model: FAO-56 style crop water need (ETc = Kc x ET0),
 * a no-storage water balance, and the FAO-33 yield response equation.
 * Kc, Ky, the effective-rain share and the heat rule are typical or assumed
 * values, so results are relative indicators, not forecasts.
 */
@Service
public class SimulationService {

    public record Scenario(String stage, double et0Mm, double rainMm,
                           double irrigationMm, double avgTmaxC) {}

    public record Outcome(double etcMm, double effectiveRainMm, double supplyMm,
                          double etaMm, double waterRatio, double waterLoss,
                          double heatLoss, double relativeYield, double extraWaterNeededMm) {}

    private static final double EFFECTIVE_RAIN_SHARE = 0.8;
    private static final double HEAT_THRESHOLD_C = 32.0;
    private static final double HEAT_LOSS_PER_C = 0.04;
    private static final double HEAT_LOSS_CAP = 0.5;

    private static final double DEFAULT_KC = 0.8;
    private static final double DEFAULT_KY = 0.5;
    private static final Map<String, Double> KC = Map.of(
            "Germination", 0.4, "Vegetative", 0.8, "Flowering", 1.15,
            "Grain filling", 1.0, "Pod filling", 1.0, "Boll development", 1.0,
            "Maturity", 0.4);
    private static final Map<String, Double> KY = Map.of(
            "Germination", 0.2, "Vegetative", 0.3, "Flowering", 0.6,
            "Grain filling", 0.5, "Pod filling", 0.5, "Boll development", 0.5,
            "Maturity", 0.1);

    public Outcome run(Scenario s) {
        double kc = KC.getOrDefault(s.stage(), DEFAULT_KC);
        double ky = KY.getOrDefault(s.stage(), DEFAULT_KY);

        double etc = kc * s.et0Mm();
        double effectiveRain = EFFECTIVE_RAIN_SHARE * s.rainMm();
        double supply = effectiveRain + s.irrigationMm();
        double eta = Math.min(etc, supply);
        double ratio = etc > 0 ? eta / etc : 1.0;

        double waterLoss = clamp(ky * (1.0 - ratio));
        double heatLoss = clamp(HEAT_LOSS_PER_C * (s.avgTmaxC() - HEAT_THRESHOLD_C), 0, HEAT_LOSS_CAP);
        double relativeYield = (1.0 - waterLoss) * (1.0 - heatLoss);
        double extraWater = Math.max(0.0, etc - supply);

        return new Outcome(etc, effectiveRain, supply, eta, ratio,
                waterLoss, heatLoss, relativeYield, extraWater);
    }

    private static double clamp(double v) {
        return clamp(v, 0.0, 1.0);
    }

    private static double clamp(double v, double lo, double hi) {
        return Math.max(lo, Math.min(hi, v));
    }
}