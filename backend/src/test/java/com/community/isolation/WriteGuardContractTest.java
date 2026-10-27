package com.community.isolation;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The public/private boundary in {@code SecurityConfig} (AUTH-11).
 *
 * <p>Public prefixes were permitted for every HTTP method, so unauthenticated
 * writes reached services that dereference the principal. Only GET is public
 * now; everything else falls through to {@code authenticated()} and answers
 * 401 through the entry point.
 */
class WriteGuardContractTest extends IsolationTestSupport {

    @Test
    @DisplayName("Unauthenticated writes under public prefixes are 401")
    void unauthenticatedWritesAreUnauthorized() throws Exception {
        mockMvc.perform(post("/api/communities")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Guarded Community\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/questions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"A guarded question\",\"body\":\"Body\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/posts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"guarded\",\"content\":\"body\",\"postType\":\"GENERAL\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/conversations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"participantIds\":[]}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("A corrupt access cookie on a protected write is 401, not a server error")
    void corruptCookieOnAProtectedWriteIsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/communities")
                        .cookie(new Cookie("access_token", "not-a-jwt"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Guarded Community\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Public reads stay available without a session")
    void publicReadsStayAnonymous() throws Exception {
        mockMvc.perform(get("/api/posts")).andExpect(status().isOk());
        mockMvc.perform(get("/api/communities")).andExpect(status().isOk());
        mockMvc.perform(get("/api/questions")).andExpect(status().isOk());
    }
}
