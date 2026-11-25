package com.krishimitra.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

import com.krishimitra.backend.service.HealthScoreService.HealthInput;
import com.krishimitra.backend.service.HealthScoreService.HealthResult;

class HealthScoreServiceTest {

    private final HealthScoreService service = new HealthScoreService();

    @Test
    void goodCropScoresFull() {
        HealthResult r = service.calculate(
                new HealthInput("Vegetative", 0.65, 0.60, 26.0, null, null, true));
        assertEquals(100, r.score());
        assertEquals("Healthy", r.category());
    }

    @Test
    void fallingLowNdviIsStressed() {
        // level 17.5 + trend 0 + temp 20 = 37.5 of 80 -> 47
        HealthResult r = service.calculate(
                new HealthInput("Vegetative", 0.30, 0.60, 26.0, null, null, true));
        assertEquals(47, r.score());
        assertEquals("Stressed", r.category());
    }

    @Test
    void heatAtThresholdRemovesTemperaturePoints() {
        // 35 + 25 + 0 = 60 of 80 -> 75
        HealthResult r = service.calculate(
                new HealthInput("Vegetative", 0.60, 0.60, 38.0, null, null, true));
        assertEquals(75, r.score());
        assertEquals("Healthy", r.category());
    }

    @Test
    void rainfedWithNoRainLosesWaterPoints() {
        // 35 + 25 + 20 + 0 = 80 of 100 -> 80
        HealthResult r = service.calculate(
                new HealthInput("Vegetative", 0.60, 0.60, 26.0, 0.0, 28.0, false));
        assertEquals(80, r.score());
    }

    @Test
    void trendIsNotScoredAtMaturity() {
        HealthResult r = service.calculate(
                new HealthInput("Maturity", 0.40, 0.70, 26.0, null, null, true));
        assertNull(r.factors().get(1).earned());
        assertEquals(100, r.score());
    }

    @Test
    void noDataGivesInsufficientData() {
        HealthResult r = service.calculate(
                new HealthInput("Vegetative", null, null, null, null, null, true));
        assertNull(r.score());
        assertEquals("Insufficient data", r.category());
    }
}