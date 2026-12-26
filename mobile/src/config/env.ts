/**
 * Public runtime environment config for the DriveEaze mobile app.
 * Never read secrets or signing keys from EXPO_PUBLIC_* variables.
 */
export const env = {
  apiBaseUrl:
    process.env.EXPO_PUBLIC_API_BASE_URL?.trim() || 'http://localhost:8080/api',
} as const;
