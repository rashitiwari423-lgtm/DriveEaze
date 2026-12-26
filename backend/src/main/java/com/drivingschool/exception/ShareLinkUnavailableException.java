package com.drivingschool.exception;

/**
 * Thrown when a public progress share link has expired or been revoked (410 Gone).
 */
public class ShareLinkUnavailableException extends RuntimeException {

    public ShareLinkUnavailableException(String message) {
        super(message);
    }
}
