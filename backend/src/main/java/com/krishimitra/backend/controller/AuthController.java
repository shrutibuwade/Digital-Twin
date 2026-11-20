package com.krishimitra.backend.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.krishimitra.backend.dto.RegisterRequest;
import com.krishimitra.backend.repository.UserRepository;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthController(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(@RequestBody RegisterRequest request) {
        if (request.fullName() == null || request.fullName().isBlank()
                || request.email() == null || !request.email().contains("@")
                || request.password() == null || request.password().length() < 8) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Name, a valid email and a password of at least 8 characters are required"));
        }

        String email = request.email().trim().toLowerCase();

        if (userRepository.emailExists(email)) {
            return ResponseEntity.status(409).body(Map.of("error", "Email already registered"));
        }

        String hash = passwordEncoder.encode(request.password());
        userRepository.save(request.fullName().trim(), email, hash);

        return ResponseEntity.status(201).body(Map.of("message", "Registered successfully"));
    }
}