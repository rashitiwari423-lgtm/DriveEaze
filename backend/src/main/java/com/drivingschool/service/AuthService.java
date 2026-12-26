package com.drivingschool.service;

import com.drivingschool.dto.AuthResponse;
import com.drivingschool.dto.LoginRequest;
import com.drivingschool.dto.RegisterUserRequest;
import com.drivingschool.dto.UserSummaryResponse;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.exception.EmailAlreadyExistsException;
import com.drivingschool.exception.ForbiddenOperationException;
import com.drivingschool.mapper.UserMapper;
import com.drivingschool.repository.UserRepository;
import com.drivingschool.security.CustomUserDetails;
import com.drivingschool.security.JwtService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Duration;
import java.time.Instant;

/**
 * Business service handling user authentication, controlled registration, and profile retrieval.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserMapper userMapper;
    private final int maxFailedAttempts;
    private final long lockoutDurationMinutes;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            UserMapper userMapper,
            @Value("${app.auth.max-failed-attempts:5}") int maxFailedAttempts,
            @Value("${app.auth.lockout-duration-minutes:15}") long lockoutDurationMinutes
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.userMapper = userMapper;
        this.maxFailedAttempts = maxFailedAttempts;
        this.lockoutDurationMinutes = lockoutDurationMinutes;
    }

    @Transactional(noRollbackFor = BadCredentialsException.class)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        Instant now = Instant.now();

        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
            );
        } catch (BadCredentialsException ex) {
            recordFailedLoginAttempt(normalizedEmail, now);
            throw ex;
        }

        CustomUserDetails principal = (CustomUserDetails) authentication.getPrincipal();
        userRepository.findById(principal.getId()).ifPresent(user -> {
            user.setFailedLoginAttempts(0);
            user.setLockedUntil(null);
            user.setLastLoginAt(now);
            userRepository.save(user);
        });

        String token = jwtService.generateToken(principal);
        UserSummaryResponse summary = new UserSummaryResponse(
                principal.getId(),
                principal.getFullName(),
                principal.getEmail(),
                principal.getPhone(),
                principal.getRole(),
                principal.isEnabled()
        );
        return new AuthResponse(token, summary);
    }

    private void recordFailedLoginAttempt(String normalizedEmail, Instant now) {
        userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(user -> {
            if (user.isCurrentlyLocked(now)) {
                return;
            }
            int attempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(attempts);
            if (attempts >= maxFailedAttempts) {
                user.setLockedUntil(now.plus(Duration.ofMinutes(lockoutDurationMinutes)));
            }
            userRepository.save(user);
        });
    }

    @Transactional
    public UserSummaryResponse registerUser(
            RegisterUserRequest request,
            CustomUserDetails actor
    ) {
        if (actor.getRole() == Role.STAFF
                && (request.role() == Role.OWNER || request.role() == Role.STAFF)) {
            throw new ForbiddenOperationException(
                    "STAFF users can only create INSTRUCTOR or LEARNER accounts."
            );
        }

        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new EmailAlreadyExistsException("A user with this email already exists.");
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPhone(request.phone() != null && !request.phone().isBlank()
                ? request.phone().trim()
                : null);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(request.role());
        user.setActive(true);

        User saved = userRepository.save(user);
        return userMapper.toSummary(saved);
    }

    @Transactional(readOnly = true)
    public UserSummaryResponse getCurrentProfile(CustomUserDetails principal) {
        return userRepository.findById(principal.getId())
                .map(userMapper::toSummary)
                .orElseGet(() -> new UserSummaryResponse(
                        principal.getId(),
                        principal.getFullName(),
                        principal.getEmail(),
                        principal.getPhone(),
                        principal.getRole(),
                        principal.isEnabled()
                ));
    }
}
