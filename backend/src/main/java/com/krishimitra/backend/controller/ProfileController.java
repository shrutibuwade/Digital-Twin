package com.krishimitra.backend.controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.krishimitra.backend.dto.ProfileRequest;
import com.krishimitra.backend.repository.ProfileRepository;
import com.krishimitra.backend.repository.UserRepository;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {

    private static final Set<String> SOILS = Set.of("loamy", "black_cotton", "clay", "sandy", "red");
    private static final Set<String> IRRIGATION = Set.of("canal", "borewell", "drip", "rainfed");
    private static final Set<String> LANGUAGES = Set.of("en", "hi");
    private static final Pattern PHONE = Pattern.compile("^[0-9]{10}$");
    private static final Pattern PIN = Pattern.compile("^[0-9]{6}$");

    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;

    public ProfileController(UserRepository userRepository, ProfileRepository profileRepository) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
    }

    private static String clean(String value, int max) {
        if (value == null || value.isBlank()) return null;
        String v = value.trim();
        return v.length() > max ? null : v;
    }

    private static boolean tooLong(String value, int max) {
        return value != null && value.trim().length() > max;
    }

    private static String join(List<String> values) {
        return values == null || values.isEmpty() ? null : String.join(",", values);
    }

    private static List<String> split(Object text) {
        if (text == null || ((String) text).isBlank()) return List.of();
        return List.of(((String) text).split(","));
    }

    @GetMapping
    public ResponseEntity<?> get(Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null) return ResponseEntity.status(401).body(Map.of("error", "Unknown user"));
        Map<String, Object> row = profileRepository.find(userId);
        if (row == null) return ResponseEntity.status(404).body(Map.of("error", "Profile not found"));

        Map<String, Object> out = new LinkedHashMap<>(row);
        out.put("soilTypes", split(row.get("soilTypes")));
        out.put("irrigationOptions", split(row.get("irrigationOptions")));
        return ResponseEntity.ok(out);
    }

    @PutMapping
    public ResponseEntity<?> update(@RequestBody ProfileRequest r, Authentication authentication) {
        Long userId = userRepository.findIdByEmail(authentication.getName());
        if (userId == null) return ResponseEntity.status(401).body(Map.of("error", "Unknown user"));

        if (r.fullName() == null || r.fullName().isBlank() || r.fullName().trim().length() > 100) {
            return bad("Name is required (max 100 characters)");
        }
        if (r.phone() != null && !r.phone().isBlank() && !PHONE.matcher(r.phone().trim()).matches()) {
            return bad("Phone must be 10 digits");
        }
        if (r.pinCode() != null && !r.pinCode().isBlank() && !PIN.matcher(r.pinCode().trim()).matches()) {
            return bad("PIN code must be 6 digits");
        }
        if (tooLong(r.village(), 100) || tooLong(r.tehsil(), 100)
                || tooLong(r.district(), 100) || tooLong(r.state(), 100)) {
            return bad("Address fields can be at most 100 characters");
        }
        String language = r.language() == null ? "en" : r.language();
        if (!LANGUAGES.contains(language)) return bad("Unknown language");
        if (r.experienceYears() != null && (r.experienceYears() < 0 || r.experienceYears() > 80)) {
            return bad("Experience must be between 0 and 80 years");
        }
        if (r.soilTypes() != null && !SOILS.containsAll(r.soilTypes())) return bad("Unknown soil type");
        if (r.irrigationOptions() != null && !IRRIGATION.containsAll(r.irrigationOptions())) {
            return bad("Unknown irrigation option");
        }

        profileRepository.updateName(userId, r.fullName().trim());
        profileRepository.upsert(userId, clean(r.phone(), 15), clean(r.village(), 100),
                clean(r.tehsil(), 100), clean(r.district(), 100), clean(r.state(), 100),
                clean(r.pinCode(), 6), language, r.experienceYears(),
                join(r.soilTypes()), join(r.irrigationOptions()));
        return ResponseEntity.ok(Map.of("message", "Profile saved"));
    }

    private ResponseEntity<?> bad(String message) {
        return ResponseEntity.badRequest().body(Map.of("error", message));
    }
}