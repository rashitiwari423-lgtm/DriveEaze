package com.drivingschool.ai;

import java.math.BigDecimal;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Centralized Phase 9 AI feature flag, kill switch, and cost/quota configuration.
 * External AI calls are DISABLED by default until explicitly approved and configured.
 */
@Component
@ConfigurationProperties(prefix = "app.ai")
public class AiProperties {

    private boolean enabled = false;
    private String provider = FakeLlmClient.PROVIDER;
    private int maxInputChars = 2000;
    private int maxOutputTokens = 400;
    private int dailyUserQuota = 30;
    private BigDecimal monthlyBudgetUsd = new BigDecimal("5.00");

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public String getProvider() {
        return provider;
    }

    public void setProvider(String provider) {
        this.provider = provider;
    }

    public int getMaxInputChars() {
        return maxInputChars;
    }

    public void setMaxInputChars(int maxInputChars) {
        this.maxInputChars = maxInputChars;
    }

    public int getMaxOutputTokens() {
        return maxOutputTokens;
    }

    public void setMaxOutputTokens(int maxOutputTokens) {
        this.maxOutputTokens = maxOutputTokens;
    }

    public int getDailyUserQuota() {
        return dailyUserQuota;
    }

    public void setDailyUserQuota(int dailyUserQuota) {
        this.dailyUserQuota = dailyUserQuota;
    }

    public BigDecimal getMonthlyBudgetUsd() {
        return monthlyBudgetUsd;
    }

    public void setMonthlyBudgetUsd(BigDecimal monthlyBudgetUsd) {
        this.monthlyBudgetUsd = monthlyBudgetUsd;
    }
}
