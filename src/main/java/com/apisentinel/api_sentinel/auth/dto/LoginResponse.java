package com.apisentinel.api_sentinel.auth.dto;

public record LoginResponse(
        String token,
        String tokenType,
        long expiresInSeconds
) {
}
