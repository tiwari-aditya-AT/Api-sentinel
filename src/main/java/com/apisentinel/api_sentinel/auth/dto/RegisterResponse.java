package com.apisentinel.api_sentinel.auth.dto;

import com.apisentinel.api_sentinel.user.Role;

public record RegisterResponse(
        String message,
        Long id,
        String name,
        String email,
        Role role
) {
}
