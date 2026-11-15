package com.community.storage;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** H-01b (SEC-13, SEC-16): only our own uploads are referenced, under server-made keys. */
class StoredMediaTest {

    private static final String KEY = "123e4567-e89b-12d3-a456-426614174000";

    @Test
    @DisplayName("Accepts our download paths, old file names included, and nothing else")
    void recognisesStoredUrls() {
        assertThat(StoredMedia.isStoredUrl("/api/storage/download/posts/" + KEY + "_photo.png")).isTrue();
        assertThat(StoredMedia.isStoredUrl("/api/storage/download/avatars/" + KEY + "_my photo (1).jpg")).isTrue();

        assertThat(StoredMedia.isStoredUrl("https://tracker.example/pixel.gif")).isFalse();
        assertThat(StoredMedia.isStoredUrl("//tracker.example/api/storage/download/posts/" + KEY + "_a.png")).isFalse();
        assertThat(StoredMedia.isStoredUrl("/api/storage/download/secrets/" + KEY + "_a.png")).isFalse();
        assertThat(StoredMedia.isStoredUrl("/api/storage/download/posts/not-a-uuid_a.png")).isFalse();
        assertThat(StoredMedia.isStoredUrl("/api/storage/download/posts/" + KEY + "_a.png?x=1")).isFalse();
        assertThat(StoredMedia.isStoredUrl("/api/storage/download/posts/" + KEY + "_../../a.png")).isFalse();
        assertThat(StoredMedia.isStoredUrl("javascript:alert(1)")).isFalse();
        assertThat(StoredMedia.isStoredUrl(null)).isFalse();
    }

    @Test
    @DisplayName("Limits a post to four attachments")
    void limitsPostMedia() {
        String url = "/api/storage/download/posts/" + KEY + "_a.png";
        StoredMedia.requirePostMedia(null);
        StoredMedia.requirePostMedia(List.of(url, url, url, url));
        assertThatThrownBy(() -> StoredMedia.requirePostMedia(List.of(url, url, url, url, url)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Builds keys from known folders and a cleaned file name")
    void buildsSafeKeys() {
        String name = StoredMedia.objectName("posts", "../../etc/pass wd.png");
        assertThat(name).startsWith("posts/").doesNotContain("..").doesNotContain(" ").endsWith("_etc_pass_wd.png");
        assertThat(StoredMedia.isStoredUrl(StoredMedia.downloadUrl(name))).isTrue();
        assertThat(StoredMedia.objectName("avatars", null)).endsWith("_file");
        assertThatThrownBy(() -> StoredMedia.objectName("../x", "a.png")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> StoredMedia.requirePrefix("secrets")).isInstanceOf(IllegalArgumentException.class);
    }
}
