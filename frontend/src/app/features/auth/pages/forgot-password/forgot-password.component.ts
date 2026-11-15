import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../../../core/auth.service';

@Component({
    selector: 'app-forgot-password',
    imports: [FormsModule, RouterLink],
    template: `
    <div class="forgot-container">
      <div class="forgot-card">
        <h1>Forgot password</h1>
        <p class="subtitle">Enter your email and we'll send you a reset link</p>

        @if (!submitted) {
          <div>
            <form (ngSubmit)="onSubmit()" #forgotForm="ngForm">
              <div class="form-group">
                <label for="email">Email</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  [(ngModel)]="email"
                  required
                  email
                  #emailInput="ngModel"
                  placeholder="Enter your email"
                  />
                @if (emailInput.invalid && emailInput.touched) {
                  <small class="error">
                    A valid email is required
                  </small>
                }
              </div>
              @if (error) {
                <div class="error-message">{{ error }}</div>
              }
              <button type="submit" [disabled]="forgotForm.invalid || loading" class="btn-primary">
                {{ loading ? 'Sending...' : 'Send reset link' }}
              </button>
            </form>
          </div>
        }

        @if (submitted) {
          <div class="success-message">
            If an account exists with that email, we've sent a reset link.
          </div>
        }

        <p class="footer-text">
          <a routerLink="/login">&larr; Back to sign in</a>
        </p>
      </div>
    </div>
    `,
    styles: [`
    .forgot-container {
      display: flex;
      justify-content: center;
      align-items: center;
      /* the area under the header, not a second 100vh inside it (R-08) */
      min-height: var(--shell-height);
      box-sizing: border-box;
      padding: var(--sp-md);
      background: var(--paper);
    }
    .forgot-card {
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
      padding: var(--sp-md);
      border-radius: var(--r-soft);
      margin-bottom: var(--sp-md);
      font-size: var(--fs-base);
      text-align: center;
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
      .forgot-card { padding: var(--sp-lg); }
      h1 { font-size: var(--fs-xl); }
      .subtitle { font-size: var(--fs-sm); }
    }
  `]
})
export class ForgotPasswordComponent {
  email = '';
  error = '';
  loading = false;
  submitted = false;

  constructor(private authService: AuthService) {}

  onSubmit(): void {
    this.loading = true;
    this.error = '';
    this.authService.forgotPassword(this.email).subscribe({
      next: () => {
        this.submitted = true;
        this.loading = false;
      },
      error: () => {
        this.submitted = true;
        this.loading = false;
      }
    });
  }
}
