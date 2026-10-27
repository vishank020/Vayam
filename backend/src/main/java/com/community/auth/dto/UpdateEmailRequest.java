package com.community.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

// WHY: The new address takes effect only after the link is clicked; the user
// receives a CHANGE_EMAIL verification email first.
public record UpdateEmailRequest(
        @NotBlank(message = "Current password is required")
        String currentPassword,

        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        String newEmail
) {}
