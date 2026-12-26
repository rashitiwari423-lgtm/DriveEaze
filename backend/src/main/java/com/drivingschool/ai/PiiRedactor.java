package com.drivingschool.ai;

import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * Redacts personal data and secrets before text leaves the server,
 * and wraps untrusted free-text fields in clear data delimiters to mitigate
 * indirect prompt injection.
 */
@Component
public class PiiRedactor {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
    private static final Pattern PHONE_PATTERN =
            Pattern.compile("(?<!\\d)(?:\\+?91[\\s-]?)?[6-9]\\d{9}(?!\\d)");
    private static final Pattern JWT_PATTERN =
            Pattern.compile("eyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+");
    private static final Pattern LONG_DIGIT_REF_PATTERN =
            Pattern.compile("\\b\\d{12,19}\\b");

    public String redact(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            return "";
        }
        String sanitized = JWT_PATTERN.matcher(rawText).replaceAll("[REDACTED_TOKEN]");
        sanitized = EMAIL_PATTERN.matcher(sanitized).replaceAll("[REDACTED_EMAIL]");
        sanitized = LONG_DIGIT_REF_PATTERN.matcher(sanitized).replaceAll("[REDACTED_NUMBER]");
        sanitized = PHONE_PATTERN.matcher(sanitized).replaceAll("[REDACTED_PHONE]");
        return sanitized;
    }

    /**
     * Wraps untrusted user or staff free-text so the model treats it strictly as data.
     */
    public String wrapUntrustedData(String label, String rawText) {
        String safeLabel = (label == null || label.isBlank()) ? "DATA" : label.trim().toUpperCase();
        String redacted = redact(rawText).replace("<<<", "").replace(">>>", "");
        return "<<<UNTRUSTED_" + safeLabel + "_START>>>\n"
                + redacted
                + "\n<<<UNTRUSTED_" + safeLabel + "_END>>>";
    }
}
