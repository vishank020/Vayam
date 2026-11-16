import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../../../core/auth.service';

@Component({
    selector: 'app-reset-password',
    imports: [FormsModule, RouterLink],
    template: `
    <div class="reset-container">
      <div class="reset-card">
        <h1>Reset password</h1>
        <p class="subtitle">Choose a new password for your account</p>

        @if (!submitted) {
          <div>
            <form (ngSubmit)="onSubmit()" #resetForm="ngForm">
              <div class="form-group">
                <label for="newPassword">New password</label>
                <div class="password-field">
                  <input
                    id="newPassword"
                    name="newPassword"
                    [type]="showNewPassword ? 'text' : 'password'"
                    [(ngModel)]="newPassword"
                    required
                    pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&._#\\\\-]).{8,100}$"
                    #newPasswordInput="ngModel"
                    placeholder="At least 8 characters"
                    class="password-input"
                    />
                  <button type="button" (click)="showNewPassword = !showNewPassword"
                    class="password-toggle" aria-label="Show password" [attr.aria-pressed]="showNewPassword">
                    @if (showNewPassword) {
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                        <line x1="1" y1="1" x2="23" y2="23"></line>
                      </svg>
                    }
                    @if (!showNewPassword) {
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                    }
                  </button>
                </div>
                @if (newPasswordInput.invalid && newPasswordInput.touched) {
                  <small class="error">
                    Password must be 8-100 characters and contain at least one uppercase, lowercase, digit, and special character (&#64;$!%*?&._#-).
                  </small>
                }
              </div>
              <div class="form-group">
                <label for="confirmPassword">Confirm password</label>
                <div class="password-field">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    [type]="showConfirmPassword ? 'text' : 'password'"
                    [(ngModel)]="confirmPassword"
                    required
                    #confirmPasswordInput="ngModel"
                    placeholder="Re-enter your password"
                    class="password-input"
                    />
                  <button type="button" (click)="showConfirmPassword = !showConfirmPassword"
                    class="password-toggle" aria-label="Show password" [attr.aria-pressed]="showConfirmPassword">
                    @if (showConfirmPassword) {
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                        <line x1="1" y1="1" x2="23" y2="23"></line>
                      </svg>
                    }
                    @if (!showConfirmPassword) {
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                    }
                  </button>
                </div>
                @if (confirmPasswordInput.touched && newPassword !== confirmPassword) {
                  <small class="error">
                    Passwords do not match
                  </small>
                }
              </div>
              @if (error) {
                <div class="error-message">{{ error }}</div>
              }
              <button type="submit" [disabled]="resetForm.invalid || loading || newPassword !== confirmPassword" class="btn-primary">
                {{ loading ? 'Resetting...' : 'Reset password' }}
              </button>
            </form>
          </div>
        }

        @if (submitted) {
          <div class="success-message">
            Password reset successfully!
            <a routerLink="/login" class="success-link">Sign in with your new password</a>
          </div>
        }

        <p class="footer-text">
          <a routerLink="/login">&larr; Back to sign in</a>
        </p>
      </div>
    </div>
    `,
    styles: [`
    .reset-container {
      display: flex;
      justify-content: center;
      align-items: center;
      /* the area under the header, not a second 100vh inside it (R-08) */
      min-height: var(--shell-height);
      box-sizing: border-box;
      padding: var(--sp-md);
      background: var(--paper);
    }
    .reset-card {
      background: var(--surface);
      border: 1px solid var(--rule);
      padding: var(--sp-2xl);
      border-radius: var(--r-soft);
      width: 100%;
      max-width: var(--container-narrow);
    }
    h1 {
      margin: 0 0 var(--sp-xs);
      font-size: var(--fs-2xl);
      color: var(--ink);
    }
    .subtitle {
      color: var(--muted);
      margin-bottom: var(--sp-lg);
    }
    .form-group {
      margin-bottom: var(--sp-md);
    }
    label {
      display: block;
      margin-bottom: var(--sp-sm);
      font-weight: 500;
      color: var(--ink);
    }
    input {
      width: 100%;
      padding: var(--sp-sm) var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      font-size: var(--fs-base);
      box-sizing: border-box;
    }
    input:focus {
      border-color: var(--signal);
    }
    .error {
      color: var(--danger);
      font-size: var(--fs-sm);
      margin-top: var(--sp-xs);
      display: block;
    }
    .error-message {
      background: var(--danger-surface);
      color: var(--danger-strong);
      padding: var(--sp-sm);
      border-radius: var(--r-soft);
      margin-bottom: var(--sp-md);
      font-size: var(--fs-sm);
    }
    .success-message {
      background: var(--success-surface);
      color: var(--success-strong);
      padding: var(--sp-lg);
      border-radius: var(--r-soft);
      margin-bottom: var(--sp-md);
      font-size: var(--fs-base);
      text-align: center;
      display: flex;
      flex-direction: column;
      gap: var(--sp-md);
    }
    .success-link {
      color: var(--signal);
      text-decoration: none;
      font-weight: 600;
    }
    .success-link:hover {
      text-decoration: underline;
    }
    .btn-primary {
      width: 100%;
      padding: var(--sp-md);
      background: var(--signal);
      color: var(--on-signal);
      border: none;
      border-radius: var(--r-soft);
      font-size: var(--fs-base);
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
    }
    .btn-primary:hover:not(:disabled) {
      background: var(--signal-strong);
    }
    .btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .footer-text {
      text-align: center;
      margin-top: var(--sp-lg);
      color: var(--muted);
    }
    .footer-text a {
      color: var(--signal);
      text-decoration: none;
      font-weight: 500;
    }
    .footer-text a:hover {
      text-decoration: underline;
    }

    @media (max-width: 767px) {
      .reset-card { padding: var(--sp-lg); }
      h1 { font-size: var(--fs-xl); }
      .subtitle { font-size: var(--fs-sm); }
    }
  `]
})
export class ResetPasswordComponent implements OnInit {
  token = '';
  newPassword = '';
  confirmPassword = '';
  showNewPassword = false;
  showConfirmPassword = false;
  error = '';
  loading = false;
  submitted = false;

  constructor(
    private authService: AuthService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.token = params['token'] || '';
    });
  }

  onSubmit(): void {
    if (this.newPassword !== this.confirmPassword) {
      this.error = 'Passwords do not match.';
      return;
    }

    this.loading = true;
    this.error = '';
    this.authService.resetPassword(this.token, this.newPassword).subscribe({
      next: () => {
        this.submitted = true;
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.message || 'Could not reset password. The link may have expired.';
        this.loading = false;
      }
    });
  }
}
