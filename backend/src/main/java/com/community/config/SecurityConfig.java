package com.community.config;

import com.community.auth.JwtAuthenticationFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.http.HttpMethod;

import java.io.IOException;
import java.time.Instant;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthFilter;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            // WHY: CORS must run inside the security chain. As a plain servlet filter it ran
            // after Spring Security, so a browser preflight (OPTIONS, no cookie) to any
            // authenticated endpoint got a 401 without CORS headers and the SPA on another
            // origin saw "Failed to fetch" for every JSON write. withDefaults() uses the
            // "corsFilter" bean from CorsConfig, so the origin list stays in one place.
            .cors(Customizer.withDefaults())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/auth/**").permitAll()
                .requestMatchers("/ws/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/users/*/followers", "/api/users/*/following", "/api/users/*/follow-counts", "/api/users/*/is-following").permitAll()
                .requestMatchers("/api/anonymous/**").permitAll()
                // WHY: Only reads are public. With a method-agnostic matcher,
                // unauthenticated writes reached services that dereference the
                // principal, producing 400s/500s instead of 401 (AUTH-11).
                .requestMatchers(HttpMethod.GET, "/api/communities/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/questions/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/posts/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/search").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/users/by-username/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/users/*/projects").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/storage/download/**").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated()
            )
            // WHY: Without an entry point Spring Security answers 403 for a
            // missing session, which clients cannot distinguish from "you are
            // signed in but not allowed" (AUTH-11).
            .exceptionHandling(ex -> ex.authenticationEntryPoint(SecurityConfig::unauthorized))
            // The API returns data, never pages: nothing may frame it or run from it (H-01d, SEC-24).
            // Spring's defaults already add nosniff, X-Frame-Options DENY, no-cache and HSTS on HTTPS.
            .headers(headers -> headers
                .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'none'; frame-ancestors 'none'; base-uri 'none'"))
                .referrerPolicy(referrer -> referrer.policy(
                    org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)))
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    /** Keeps the 401 body in the same shape as {@code GlobalExceptionHandler}. */
    private static void unauthorized(HttpServletRequest request,
                                     HttpServletResponse response,
                                     org.springframework.security.core.AuthenticationException exception)
            throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(
                "{\"status\":401,\"error\":\"Unauthorized\","
                        + "\"message\":\"Authentication required\","
                        + "\"timestamp\":\"" + Instant.now() + "\"}");
    }
}
