package com.drivingschool.ai;

/**
 * Provider-agnostic gateway contract for LLM calls.
 * Implementations must enforce timeouts, return token counts for cost tracking,
 * and never log raw prompts or personal data.
 */
public interface LlmClient {

    String providerName();

    LlmResponse generate(LlmRequest request);
}
