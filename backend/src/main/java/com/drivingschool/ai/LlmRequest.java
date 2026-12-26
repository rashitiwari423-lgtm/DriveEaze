package com.drivingschool.ai;

/**
 * Normalized request payload passed to an LlmClient adapter.
 */
public record LlmRequest(
        String feature,
        String promptTemplateVersion,
        String systemInstruction,
        String redactedUserContent,
        int maxOutputTokens,
        double temperature
) {
}
