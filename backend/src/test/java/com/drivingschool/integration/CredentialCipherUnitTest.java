package com.drivingschool.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.drivingschool.integration.vault.CredentialCipher;
import com.drivingschool.integration.vault.CredentialCipher.EncryptedSecret;
import java.security.SecureRandom;
import org.junit.jupiter.api.Test;

/**
 * Pure unit tests for AES-256-GCM credential vault encryption (zero DB or external calls).
 */
class CredentialCipherUnitTest {

    private static byte[] randomKey() {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        return key;
    }

    @Test
    void encryptsAndDecryptsRoundTripWithUniqueNonces() {
        CredentialCipher cipher = new CredentialCipher(randomKey(), 1);
        String apiKey = "rzp_test_superSecret1234";

        EncryptedSecret first = cipher.encrypt(apiKey);
        EncryptedSecret second = cipher.encrypt(apiKey);

        assertNotEquals(apiKey, first.ciphertextBase64());
        assertNotEquals(first.ivBase64(), second.ivBase64(), "Each encryption must use a fresh random IV");
        assertNotEquals(first.ciphertextBase64(), second.ciphertextBase64());
        assertEquals(apiKey, cipher.decrypt(first));
        assertEquals(apiKey, cipher.decrypt(second));
    }

    @Test
    void rejectsWrongKeyVersionAndWrongKeyAndInvalidKeyLength() {
        CredentialCipher v1 = new CredentialCipher(randomKey(), 1);
        CredentialCipher v2 = new CredentialCipher(randomKey(), 2);
        EncryptedSecret encrypted = v1.encrypt("ses_secret_key_value");

        assertThrows(IllegalStateException.class, () -> v2.decrypt(encrypted));
        assertThrows(IllegalArgumentException.class, () -> new CredentialCipher(new byte[16], 1));

        CredentialCipher differentKeySameVersion = new CredentialCipher(randomKey(), 1);
        assertThrows(IllegalStateException.class, () -> differentKeySameVersion.decrypt(encrypted));
    }

    @Test
    void masksSecretShowingAtMostLastFourChars() {
        assertEquals("****1234", CredentialCipher.maskSecret("rzp_test_1234"));
        assertEquals("****", CredentialCipher.maskSecret("abc"));
        assertEquals("", CredentialCipher.maskSecret(""));
    }
}
