package com.drivingschool.dto;

import java.time.Instant;

public record ShareLinkResponse(
        String message,
        Long id,
        String token,
        String shareUrl,
        boolean active,
        Instant expiresAt,
        Instant createdAt,
        Instant revokedAt,
        int viewCount
) {
}
