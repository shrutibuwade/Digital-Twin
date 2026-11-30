package com.krishimitra.backend.dto;

import java.util.List;

public record ProfileRequest(String fullName, String phone, String village, String tehsil,
                             String district, String state, String pinCode, String language,
                             Integer experienceYears, List<String> soilTypes,
                             List<String> irrigationOptions) {
}