package com.krishimitra.backend.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.krishimitra.backend.dto.LoginRequest;
import com.krishimitra.backend.dto.RegisterRequest;
import com.krishimitra.backend.repository.UserRepository;
import com.krishimitra.backend.security.JwtService;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(UserRepository userRepository,
                          PasswordEncoder passwordEncoder,
                          JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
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

    @PostMapping("/login")
    public ResponseEntity<Map<String, String>> login(@RequestBody LoginRequest request) {
        if (request.email() == null || request.password() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email and password are required"));
        }

        String email = request.email().trim().toLowerCase();
        String storedHash = userRepository.findPasswordHashByEmail(email);

        if (storedHash == null || !passwordEncoder.matches(request.password(), storedHash)) {
            return ResponseEntity.status(401).body(Map.of("error", "Invalid email or password"));
        }

        String token = jwtService.createToken(email);
        return ResponseEntity.ok(Map.of("token", token));
    }
}