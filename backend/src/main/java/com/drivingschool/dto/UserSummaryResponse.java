package com.drivingschool.dto;

import com.drivingschool.entity.Role;

/**
 * Safe public/authenticated user profile projection without credentials or secrets.
 */
public record UserSummaryResponse(
        Long id,
        String name,
        String email,
        String phone,
        Role role,
        boolean active
) {
}
