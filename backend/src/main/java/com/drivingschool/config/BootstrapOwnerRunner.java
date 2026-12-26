package com.drivingschool.config;

import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Seeds an initial OWNER user if no OWNER exists and bootstrap credentials are provided via environment variables.
 */
@Configuration
public class BootstrapOwnerRunner {

    private static final Logger log = LoggerFactory.getLogger(BootstrapOwnerRunner.class);

    @Bean
    ApplicationRunner seedInitialOwner(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.bootstrap.owner.name:System Owner}") String ownerName,
            @Value("${app.bootstrap.owner.email:}") String ownerEmail,
            @Value("${app.bootstrap.owner.password:}") String ownerPassword
    ) {
        return args -> {
            if (ownerEmail == null || ownerEmail.isBlank()
                    || ownerPassword == null || ownerPassword.isBlank()) {
                return;
            }

            if (userRepository.existsByRole(Role.OWNER)) {
                return;
            }

            String normalizedEmail = ownerEmail.trim().toLowerCase();
            if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
                return;
            }

            User owner = new User();
            owner.setFullName(ownerName.trim());
            owner.setEmail(normalizedEmail);
            owner.setPasswordHash(passwordEncoder.encode(ownerPassword));
            owner.setRole(Role.OWNER);
            owner.setActive(true);
            userRepository.save(owner);
            log.info("Bootstrapped initial OWNER account: {}", normalizedEmail);
        };
    }
}
