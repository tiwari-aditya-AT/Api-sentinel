package com.apisentinel.api_sentinel.auth;

import com.apisentinel.api_sentinel.auth.dto.LoginResponse;
import com.apisentinel.api_sentinel.auth.dto.RegisterRequest;
import com.apisentinel.api_sentinel.auth.dto.RegisterResponse;
import com.apisentinel.api_sentinel.security.JwtService;
import com.apisentinel.api_sentinel.user.AppUser;
import com.apisentinel.api_sentinel.user.Role;
import com.apisentinel.api_sentinel.user.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(
            JwtService jwtService,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public LoginResponse login(String email, String rawPassword) {

        AppUser user = userRepository
                .findByEmail(email.trim().toLowerCase())
                .orElseThrow(() ->
                        new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(rawPassword, user.getPassword())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        return new LoginResponse(
                jwtService.generateToken(user.getEmail()),
                "Bearer",
                jwtService.getExpirationSeconds()
        );
    }

    @Transactional
    public RegisterResponse register(RegisterRequest request) {

        String email = request.email().trim().toLowerCase();
        String name = request.name().trim();

        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email is already registered"
            );
        }

        AppUser user = new AppUser();
        user.setName(name);
        user.setEmail(email);

        // Never store the original password.
        user.setPassword(passwordEncoder.encode(request.password()));

        // Public registration must never grant ADMIN.
        user.setRole(Role.USER);

        AppUser saved = userRepository.save(user);

        return new RegisterResponse(
                "Registration successful",
                saved.getId(),
                saved.getName(),
                saved.getEmail(),
                saved.getRole()
        );
    }
}
