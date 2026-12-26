package com.drivingschool.ai;

import java.math.BigDecimal;
import org.springframework.stereotype.Component;

/**
 * Zero-cost deterministic fallback LlmClient used when external AI is disabled
 * (app.ai.enabled=false) or during local development and CI tests.
 */
@Component
public class FakeLlmClient implements LlmClient {

    public static final String PROVIDER = "fake";
    public static final String MODEL = "deterministic-fallback-v1";

    @Override
    public String providerName() {
        return PROVIDER;
    }

    @Override
    public LlmResponse generate(LlmRequest request) {
        String message = "AI assistance is currently running in offline fallback mode. "
                + "All figures shown come directly from verified database queries.";
        return new LlmResponse(
                message,
                PROVIDER,
                MODEL,
                0,
                0,
                0L,
                BigDecimal.ZERO
        );
    }
}
