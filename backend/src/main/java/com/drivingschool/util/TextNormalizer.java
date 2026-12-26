package com.drivingschool.util;

/**
 * Shared string normalization helpers for emails, trimmed fields, and uppercase codes.
 */
public final class TextNormalizer {

    private TextNormalizer() {
    }

    public static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public static String trimUpperToNull(String value) {
        String trimmed = trimToNull(value);
        return trimmed == null ? null : trimmed.toUpperCase();
    }

    public static String normalizeEmail(String email) {
        String trimmed = trimToNull(email);
        return trimmed == null ? null : trimmed.toLowerCase();
    }

    public static String normalizeVehicleNumber(String vehicleNumber) {
        if (vehicleNumber == null) {
            return null;
        }
        String compact = vehicleNumber.replaceAll("\\s+", "").toUpperCase();
        return compact.isEmpty() ? null : compact;
    }
}
