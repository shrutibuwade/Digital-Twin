package com.krishimitra.backend.dto;

import java.util.List;

public record CreateFarmRequest(String name, List<List<Double>> corners) {
}