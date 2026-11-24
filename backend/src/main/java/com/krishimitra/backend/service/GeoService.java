package com.krishimitra.backend.service;

import java.util.List;

import org.springframework.stereotype.Service;

@Service
public class GeoService {

    private static final double EARTH_RADIUS_M = 6371008.8;
    private static final double SQUARE_METERS_PER_HECTARE = 10000.0;

    public double areaHectares(List<List<Double>> corners) {
        if (corners.size() < 3) {
            return 0;
        }
        double centreLat = corners.stream().mapToDouble(c -> c.get(0)).average().orElse(0);
        double centreLon = corners.stream().mapToDouble(c -> c.get(1)).average().orElse(0);
        double cosLat = Math.cos(Math.toRadians(centreLat));

        int n = corners.size();
        double[] x = new double[n];
        double[] y = new double[n];
        for (int i = 0; i < n; i++) {
            x[i] = Math.toRadians(corners.get(i).get(1) - centreLon) * EARTH_RADIUS_M * cosLat;
            y[i] = Math.toRadians(corners.get(i).get(0) - centreLat) * EARTH_RADIUS_M;
        }

        double twiceArea = 0;
        for (int i = 0; i < n; i++) {
            int next = (i + 1) % n;
            twiceArea += x[i] * y[next] - x[next] * y[i];
        }
        return Math.abs(twiceArea) / 2.0 / SQUARE_METERS_PER_HECTARE;
    }

    public double centroidLat(List<List<Double>> corners) {
        return corners.stream().mapToDouble(c -> c.get(0)).average().orElse(0);
    }

    public double centroidLon(List<List<Double>> corners) {
        return corners.stream().mapToDouble(c -> c.get(1)).average().orElse(0);
    }
}