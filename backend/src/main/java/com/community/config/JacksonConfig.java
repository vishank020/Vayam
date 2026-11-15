package com.community.config;

import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.databind.DeserializationFeature;

/**
 * Keeps the API's request contract across the Jackson 3 upgrade (H-01f).
 *
 * <p>Jackson 3 turns on {@code FAIL_ON_NULL_FOR_PRIMITIVES} by default, so a request that
 * leaves out a {@code boolean} field (for example {@code saveAsDraft} on
 * {@code CreatePostRequest}) became "Malformed request body". Clients have always been
 * allowed to omit those fields and get {@code false}, as with Jackson 2.
 */
@Configuration
public class JacksonConfig {

    @Bean
    public JsonMapperBuilderCustomizer allowMissingPrimitives() {
        return builder -> builder.disable(DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES);
    }
}
