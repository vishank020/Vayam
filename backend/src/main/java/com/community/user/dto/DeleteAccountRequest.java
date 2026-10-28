package com.community.user.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Confirms an irreversible account deletion. The password is re-checked so a
 * borrowed session cannot destroy the account.
 */
public record DeleteAccountRequest(
        @NotBlank(message = "Current password is required")
        String password
) {}
