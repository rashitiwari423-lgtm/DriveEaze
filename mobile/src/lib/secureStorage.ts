import * as SecureStore from 'expo-secure-store';

const REFRESH_TOKEN_KEY = 'driveeaze_refresh_token';

/**
 * Platform-backed secure storage wrapper (iOS Keychain / Android Keystore).
 * Store ONLY the refresh token here — never use AsyncStorage for credentials.
 */
export async function saveRefreshToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
}

export async function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function clearRefreshToken(): Promise<void> {
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}
