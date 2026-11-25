package com.krishimitra.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

import com.krishimitra.backend.service.CropConfig.Crop;
import com.krishimitra.backend.service.CropStageService.CropState;

class CropStageServiceTest {

    private final CropConfig config = new CropConfig();
    private final CropStageService service = new CropStageService();
    private final Crop wheat = config.find("wheat").orElseThrow();
    private final LocalDate sown = LocalDate.of(2026, 11, 10);

    @Test
    void dayZeroIsGermination() {
        CropState state = service.calculate(wheat, sown, sown);
        assertEquals(0, state.ageDays());
        assertEquals("Germination", state.stage());
        assertEquals(1, state.dayInStage());
    }

    @Test
    void day15StartsVegetative() {
        CropState state = service.calculate(wheat, sown, sown.plusDays(15));
        assertEquals("Vegetative", state.stage());
        assertEquals(1, state.dayInStage());
    }

    @Test
    void day14IsStillGermination() {
        assertEquals("Germination", service.calculate(wheat, sown, sown.plusDays(14)).stage());
    }

    @Test
    void harvestDateIsSowingPlusTotalDays() {
        CropState state = service.calculate(wheat, sown, sown.plusDays(10));
        assertEquals(sown.plusDays(125), state.expectedHarvestDate());
    }

    @Test
    void olderThanTotalIsMarkedPastMaturity() {
        CropState state = service.calculate(wheat, sown, sown.plusDays(200));
        assertEquals("Maturity", state.stage());
        assertTrue(state.pastMaturity());
    }

    @Test
    void withinCycleIsNotPastMaturity() {
        assertFalse(service.calculate(wheat, sown, sown.plusDays(60)).pastMaturity());
    }

    @Test
    void futureSowingDateIsRejected() {
        assertThrows(IllegalArgumentException.class,
                () -> service.calculate(wheat, sown, sown.minusDays(1)));
    }
}