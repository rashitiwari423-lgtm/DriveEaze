package com.drivingschool.ai;

import java.math.BigDecimal;

/**
 * Normalized response returned by an LlmClient adapter with observability metadata.
 */
public record LlmResponse(
        String content,
        String provider,
        String model,
        int inputTokens,
        int outputTokens,
        long latencyMs,
        BigDecimal estimatedCostUsd
) {
}
