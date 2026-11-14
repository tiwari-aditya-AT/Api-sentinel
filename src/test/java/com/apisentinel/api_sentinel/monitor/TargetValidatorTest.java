package com.apisentinel.api_sentinel.monitor;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class TargetValidatorTest {

    @Test
    void allowsPrivateTargetsWhenConfigured() {
        TargetValidator validator = new TargetValidator(true);

        assertDoesNotThrow(() ->
                validator.validate("http://localhost:8080/health"));
        assertDoesNotThrow(() ->
                validator.validate("http://192.168.1.20/status"));
    }

    @Test
    void rejectsPrivateTargetsByDefault() {
        TargetValidator validator = new TargetValidator(false);

        assertThrows(IllegalArgumentException.class, () ->
                validator.validate("http://127.0.0.1/health"));
        assertThrows(IllegalArgumentException.class, () ->
                validator.validate("http://192.168.1.20/status"));
        assertThrows(IllegalArgumentException.class, () ->
                validator.validate("http://[::1]/health"));
    }

    @Test
    void rejectsUnsupportedOrMalformedUrls() {
        TargetValidator validator = new TargetValidator(true);

        assertThrows(IllegalArgumentException.class, () ->
                validator.validate("ftp://example.com/file"));
        assertThrows(IllegalArgumentException.class, () ->
                validator.validate("not a url"));
        assertThrows(IllegalArgumentException.class, () ->
                validator.validate("https://user:password@example.com"));
        assertThrows(IllegalArgumentException.class, () ->
                validator.validate("https://"));
    }
}
