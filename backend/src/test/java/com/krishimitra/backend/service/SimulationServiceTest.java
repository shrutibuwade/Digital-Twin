package com.krishimitra.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import com.krishimitra.backend.service.SimulationService.Outcome;
import com.krishimitra.backend.service.SimulationService.Scenario;

class SimulationServiceTest {

    private static final double DELTA = 1e-6;
    private final SimulationService service = new SimulationService();

    // Vegetative: Kc 0.8, Ky 0.3. ET0 28 mm -> ETc 22.4 mm.

    @Test
    void fullyIrrigatedCoolCropHasNoLoss() {
        Outcome o = service.run(new Scenario("Vegetative", 28.0, 0.0, 22.4, 26.0));
        assertEquals(22.4, o.etcMm(), DELTA);
        assertEquals(1.0, o.waterRatio(), DELTA);
        assertEquals(1.0, o.relativeYield(), DELTA);
        assertEquals(0.0, o.extraWaterNeededMm(), DELTA);
    }

    @Test
    void twentyPercentLessIrrigationGivesSixPercentLoss() {
        // supply 17.92 -> ratio 0.8 -> loss 0.3 x 0.2 = 0.06 -> yield 0.94
        Outcome o = service.run(new Scenario("Vegetative", 28.0, 0.0, 17.92, 26.0));
        assertEquals(0.8, o.waterRatio(), DELTA);
        assertEquals(0.06, o.waterLoss(), DELTA);
        assertEquals(0.94, o.relativeYield(), DELTA);
        assertEquals(4.48, o.extraWaterNeededMm(), DELTA);
    }

    @Test
    void heatAbove32CutsYieldFourPercentPerDegree() {
        // 35 C -> heat loss 0.04 x 3 = 0.12 -> yield 0.88
        Outcome o = service.run(new Scenario("Vegetative", 28.0, 0.0, 22.4, 35.0));
        assertEquals(0.12, o.heatLoss(), DELTA);
        assertEquals(0.88, o.relativeYield(), DELTA);
    }

    @Test
    void rainCountsAtEightyPercent() {
        // rain 10 mm -> effective 8; irrigation 14.4 -> supply 22.4 -> no loss
        Outcome o = service.run(new Scenario("Vegetative", 28.0, 10.0, 14.4, 26.0));
        assertEquals(8.0, o.effectiveRainMm(), DELTA);
        assertEquals(1.0, o.waterRatio(), DELTA);
    }

    @Test
    void extraWaterNeverMakesRatioAboveOne() {
        Outcome o = service.run(new Scenario("Vegetative", 28.0, 50.0, 50.0, 26.0));
        assertEquals(1.0, o.waterRatio(), DELTA);
        assertEquals(1.0, o.relativeYield(), DELTA);
    }

    @Test
    void floweringIsMoreSensitiveToWaterShortage() {
        Outcome veg = service.run(new Scenario("Vegetative", 28.0, 0.0, 0.0, 26.0));
        Outcome flower = service.run(new Scenario("Flowering", 28.0, 0.0, 0.0, 26.0));
        assertTrue(flower.relativeYield() < veg.relativeYield());
    }
}