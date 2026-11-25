package com.krishimitra.backend.service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.springframework.stereotype.Service;

import com.krishimitra.backend.service.CropConfig.Crop;
import com.krishimitra.backend.service.CropConfig.Stage;

@Service
public class CropStageService {

    public record CropState(int ageDays, String stage, int dayInStage, int stageLengthDays,
                            LocalDate expectedHarvestDate, boolean pastMaturity) {}

    public CropState calculate(Crop crop, LocalDate sowingDate, LocalDate today) {
        int age = (int) ChronoUnit.DAYS.between(sowingDate, today);
        if (age < 0) {
            throw new IllegalArgumentException("Sowing date is in the future");
        }

        LocalDate harvest = sowingDate.plusDays(crop.totalDays());
        List<Stage> stages = crop.stages();

        int start = 0;
        for (Stage stage : stages) {
            int end = start + stage.lengthDays();
            if (age < end) {
                return new CropState(age, stage.name(), age - start + 1,
                        stage.lengthDays(), harvest, false);
            }
            start = end;
        }

        Stage last = stages.get(stages.size() - 1);
        return new CropState(age, last.name(), last.lengthDays(), last.lengthDays(), harvest, true);
    }
}