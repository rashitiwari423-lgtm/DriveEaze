package com.drivingschool.integration.vault;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Pure-JDK AES-256-GCM cipher for encrypting tenant integration credentials at rest.
 *
 * Security invariants:
 *   - 256-bit (32-byte) key supplied strictly from server secrets store / env.
 *   - Unique random 12-byte IV (nonce) generated per encryption call.
 *   - 128-bit GCM authentication tag detects any tampering.
 *   - Key version is stored alongside ciphertext to support safe key rotation.
 */
public final class CredentialCipher {

    private static final String ALGORITHM = "AES/GCM/NoPadding";
    private static final int KEY_BYTES = 32;
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final SecretKey secretKey;
    private final int keyVersion;
    private final SecureRandom secureRandom = new SecureRandom();

    public CredentialCipher(byte[] keyBytes, int keyVersion) {
        if (keyBytes == null || keyBytes.length != KEY_BYTES) {
            throw new IllegalArgumentException("Credential cipher requires exactly a 32-byte AES-256 key.");
        }
        if (keyVersion <= 0) {
            throw new IllegalArgumentException("Key version must be positive.");
        }
        this.secretKey = new SecretKeySpec(keyBytes.clone(), "AES");
        this.keyVersion = keyVersion;
    }

    public EncryptedSecret encrypt(String plaintext) {
        if (plaintext == null || plaintext.isEmpty()) {
            throw new IllegalArgumentException("Plaintext secret must not be blank.");
        }
        byte[] iv = new byte[IV_BYTES];
        secureRandom.nextBytes(iv);
        try {
            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.ENCRYPT_MODE, secretKey, new GCMParameterSpec(TAG_BITS, iv));
            byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            return new EncryptedSecret(
                    Base64.getEncoder().encodeToString(ciphertext),
                    Base64.getEncoder().encodeToString(iv),
                    keyVersion
            );
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Failed to encrypt integration credential.", ex);
        }
    }

    public String decrypt(EncryptedSecret secret) {
        if (secret == null || secret.ciphertextBase64() == null || secret.ivBase64() == null) {
            throw new IllegalArgumentException("Encrypted secret payload is incomplete.");
        }
        if (secret.keyVersion() != this.keyVersion) {
            throw new IllegalStateException(
                    "Key version mismatch: expected " + this.keyVersion + ", got " + secret.keyVersion()
            );
        }
        byte[] ciphertext = Base64.getDecoder().decode(secret.ciphertextBase64());
        byte[] iv = Base64.getDecoder().decode(secret.ivBase64());
        try {
            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.DECRYPT_MODE, secretKey, new GCMParameterSpec(TAG_BITS, iv));
            byte[] plaintext = cipher.doFinal(ciphertext);
            return new String(plaintext, StandardCharsets.UTF_8);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Failed to decrypt or verify integration credential.", ex);
        }
    }

    /**
     * Returns a masked hint showing at most the last 4 characters for safe UI display.
     */
    public static String maskSecret(String secret) {
        if (secret == null || secret.isEmpty()) {
            return "";
        }
        if (secret.length() <= 4) {
            return "****";
        }
        return "****" + secret.substring(secret.length() - 4);
    }

    public record EncryptedSecret(String ciphertextBase64, String ivBase64, int keyVersion) {
    }
}
