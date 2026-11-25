package com.krishimitra.backend.dto;

public record SimulationRequest(Double tempChangeC, Double rainChangePercent,
                                Double irrigationMm, Double baselineIrrigationMm) {
}