package com.apisentinel.api_sentinel.monitor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;

/**
 * Validates monitor targets before they are stored and again before every
 * check. Re-validating at check time prevents a hostname from pointing at an
 * internal address after the monitor was created (DNS rebinding).
 */
@Component
public class TargetValidator {

    private static final String INVALID_TARGET_MESSAGE =
            "Enter a valid public HTTP or HTTPS URL";

    private final boolean allowPrivateTargets;

    public TargetValidator(
            @Value("${monitoring.allow-private-targets:false}")
            boolean allowPrivateTargets) {
        this.allowPrivateTargets = allowPrivateTargets;
    }

    public URI validate(String rawUrl) {
        try {
            URI uri = URI.create(rawUrl.trim());
            String scheme = uri.getScheme();

            boolean isHttp = "http".equalsIgnoreCase(scheme)
                    || "https".equalsIgnoreCase(scheme);

            if (uri.getHost() == null
                    || !isHttp
                    || uri.getUserInfo() != null) {
                throw new IllegalArgumentException(INVALID_TARGET_MESSAGE);
            }

            if (!allowPrivateTargets
                    && resolvesToPrivateAddress(uri.getHost())) {
                throw new IllegalArgumentException(INVALID_TARGET_MESSAGE);
            }

            return uri;

        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException(INVALID_TARGET_MESSAGE, ex);
        }
    }

    private boolean resolvesToPrivateAddress(String host) {
        try {
            InetAddress[] addresses = InetAddress.getAllByName(host);

            return addresses.length == 0
                    || java.util.Arrays.stream(addresses)
                    .anyMatch(this::isPrivateAddress);

        } catch (UnknownHostException ex) {
            return true;
        }
    }

    private boolean isPrivateAddress(InetAddress address) {
        if (address.isAnyLocalAddress()
                || address.isLoopbackAddress()
                || address.isLinkLocalAddress()
                || address.isSiteLocalAddress()
                || address.isMulticastAddress()) {
            return true;
        }

        byte[] bytes = address.getAddress();

        if (bytes.length == 4) {
            int first = bytes[0] & 0xff;
            int second = bytes[1] & 0xff;
            int third = bytes[2] & 0xff;

            // Carrier-grade NAT, documentation, benchmarking, and reserved
            // address ranges that should never be exposed as public targets.
            return (first == 100 && second >= 64 && second <= 127)
                    || (first == 192 && second == 0 && third == 0)
                    || (first == 192 && second == 0 && third == 2)
                    || (first == 198 && (second == 18 || second == 19))
                    || (first == 198 && second == 51 && third == 100)
                    || (first == 203 && second == 0 && third == 113)
                    || first >= 240;
        }

        if (bytes.length == 16) {
            // IPv6 unique-local (fc00::/7) and documentation (2001:db8::/32).
            return (bytes[0] & 0xfe) == 0xfc
                    || (bytes[0] == 0x20
                    && bytes[1] == 0x01
                    && bytes[2] == 0x0d
                    && bytes[3] == 0xb8);
        }

        return false;
    }
}
