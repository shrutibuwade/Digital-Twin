package com.krishimitra.backend.controller;

import java.util.Map;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

@RestController
@RequestMapping("/api")
public class NdviController {

    private final RestClient restClient = RestClient.create("http://127.0.0.1:8000");

    @GetMapping("/ndvi")
    public ResponseEntity<Map<String, Object>> ndvi(
            @RequestParam double nir,
            @RequestParam double red) {
        try {
            Map<String, Object> result = restClient.get()
                    .uri(uri -> uri.path("/ndvi")
                            .queryParam("nir", nir)
                            .queryParam("red", red)
                            .build())
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});
            return ResponseEntity.ok(result);
        } catch (HttpClientErrorException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid NDVI input"));
        } catch (Exception e) {
            return ResponseEntity.status(503).body(Map.of("error", "AI service unavailable"));
        }
    }
}