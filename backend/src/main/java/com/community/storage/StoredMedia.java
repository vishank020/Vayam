package com.community.storage;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * What may be stored and referenced as media (H-01b, SEC-13, SEC-16).
 *
 * <p>Uploads go under a fixed set of prefixes with a server-made key, and the URLs a
 * post, profile or community stores must point at our own storage. Any other URL would
 * let a post load a third-party tracking pixel for every reader.
 */
public final class StoredMedia {

    /** The prefixes the frontend uploads under; "uploads" is the endpoint's default. */
    public static final Set<String> PREFIXES = Set.of("avatars", "banners", "covers", "posts", "uploads");

    /** Media per post, as the composer allows (`MAX_FILES` in create-post). */
    public static final int MAX_POST_MEDIA = 4;

    private static final String DOWNLOAD = "/api/storage/download/";

    /**
     * Our own download path: a known prefix, then the server's UUID key. The file-name part
     * may be anything without a path, query or fragment separator, so keys stored before
     * file names were cleaned still validate.
     */
    private static final Pattern STORED_URL = Pattern.compile(
            "^/api/storage/download/(avatars|banners|covers|posts|uploads)/"
                    + "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}_[^/?#\\\\\\p{Cntrl}]{1,255}$");

    private StoredMedia() {
    }

    public static boolean isStoredUrl(String url) {
        return url != null && STORED_URL.matcher(url).matches();
    }

    /** Null or empty means "leave it / clear it"; anything else must be one of ours. */
    public static void requireStoredOrEmpty(String url, String field) {
        if (url != null && !url.isEmpty() && !isStoredUrl(url)) {
            throw new IllegalArgumentException(field + " must be an uploaded file.");
        }
    }

    public static void requirePostMedia(List<String> urls) {
        if (urls == null) {
            return;
        }
        if (urls.size() > MAX_POST_MEDIA) {
            throw new IllegalArgumentException("Attach at most " + MAX_POST_MEDIA + " files.");
        }
        for (String url : urls) {
            if (!isStoredUrl(url)) {
                throw new IllegalArgumentException("Attachments must be uploaded files.");
            }
        }
    }

    public static String requirePrefix(String prefix) {
        if (prefix == null || !PREFIXES.contains(prefix)) {
            throw new IllegalArgumentException("Unknown upload folder.");
        }
        return prefix;
    }

    /** A server-made key: the prefix, a UUID and the file name reduced to safe characters. */
    public static String objectName(String prefix, String originalFilename) {
        String name = originalFilename == null ? "" : originalFilename.replaceAll("[^A-Za-z0-9._-]", "_");
        name = name.replaceAll("^[._]+", "");
        if (name.length() > 100) {
            name = name.substring(name.length() - 100);
        }
        if (name.isEmpty()) {
            name = "file";
        }
        return requirePrefix(prefix) + "/" + UUID.randomUUID() + "_" + name;
    }

    public static String downloadUrl(String objectName) {
        return DOWNLOAD + objectName;
    }
}
