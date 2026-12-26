package com.drivingschool.ai;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * Verifies that every numeric value cited in an AI-generated explanation
 * appears in the authoritative tool output numbers (prevents fabricated metrics).
 */
@Component
public class NumericGroundingVerifier {

    private static final Pattern NUMBER_PATTERN =
            Pattern.compile("(?<![A-Za-z])\\d+(?:,\\d{2,3})*(?:\\.\\d+)?(?![A-Za-z])");

    public VerificationResult verify(String generatedText, Set<BigDecimal> allowedNumbers) {
        if (generatedText == null || generatedText.isBlank()) {
            return new VerificationResult(true, Set.of());
        }

        Set<BigDecimal> normalizedAllowed = new HashSet<>();
        if (allowedNumbers != null) {
            for (BigDecimal num : allowedNumbers) {
                if (num != null) {
                    normalizedAllowed.add(num.stripTrailingZeros());
                }
            }
        }

        Set<String> ungrounded = new HashSet<>();
        Matcher matcher = NUMBER_PATTERN.matcher(generatedText);
        while (matcher.find()) {
            String raw = matcher.group().replace(",", "");
            try {
                BigDecimal candidate = new BigDecimal(raw).stripTrailingZeros();
                if (!normalizedAllowed.contains(candidate)) {
                    ungrounded.add(matcher.group());
                }
            } catch (NumberFormatException ignored) {
                // Skip non-parseable matches safely
            }
        }

        return new VerificationResult(ungrounded.isEmpty(), ungrounded);
    }

    public record VerificationResult(boolean grounded, Set<String> ungroundedNumbers) {
    }
}
