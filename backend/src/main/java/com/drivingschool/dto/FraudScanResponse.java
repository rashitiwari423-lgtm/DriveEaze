package com.drivingschool.dto;

public record FraudScanResponse(
        String message,
        int alertsCreated
) {
}
