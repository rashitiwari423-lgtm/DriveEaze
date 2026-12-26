package com.drivingschool.mapper;

import com.drivingschool.dto.UserSummaryResponse;
import com.drivingschool.entity.User;
import org.springframework.stereotype.Component;

/**
 * Maps User JPA entities to safe API DTOs.
 */
@Component
public class UserMapper {

    public UserSummaryResponse toSummary(User user) {
        return new UserSummaryResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getRole(),
                user.isActive()
        );
    }
}
