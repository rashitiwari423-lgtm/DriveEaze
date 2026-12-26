package com.drivingschool.repository;

import com.drivingschool.entity.Tenant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Platform-level repository for managing driving school tenant accounts.
 */
public interface TenantRepository extends JpaRepository<Tenant, Long> {

    Optional<Tenant> findBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCase(String slug);
}
