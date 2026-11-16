import { Component } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../../../core/auth.service';
import { safeRedirectUrl } from '../../../../core/sign-in.service';

@Component({
    selector: 'app-login',
    imports: [FormsModule, RouterLink],
    template: `
    <div class="login-container">
      <div class="login-card">
        @if (step === 'login') {
          <h1>Sign in</h1>
        }
        @if (step === 'login') {
          <p class="subtitle">Welcome back.</p>
        }

        @if (step === '2fa') {
          <h1>Two-factor authentication</h1>
        }
        @if (step === '2fa') {
          <p class="subtitle">Enter the 6-digit code from your authenticator app</p>
        }

        @if (step === 'login') {
          <form (ngSubmit)="onSubmit()" #loginForm="ngForm">
            <div class="form-group">
              <label for="username">Username</label>
              <input
                id="username"
                name="username"
                [(ngModel)]="username"
                required
                #usernameInput="ngModel"
                placeholder="Enter your username"
                />
              @if (usernameInput.invalid && usernameInput.touched) {
                <small class="error">
                  Username is required
                </small>
              }
            </div>
            <div class="form-group">
              <label for="password">Password</label>
              <div class="password-field">
                <input
                  id="password"
                  name="password"
                  [type]="showPassword ? 'text' : 'password'"
                  [(ngModel)]="password"
                  required
                  #passwordInput="ngModel"
                  placeholder="Enter your password"
                  class="password-input"
                  />
                <button type="button" (click)="showPassword = !showPassword"
                  class="password-toggle" aria-label="Show password" [attr.aria-pressed]="showPassword">
                  @if (showPassword) {
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                      <line x1="1" y1="1" x2="23" y2="23"></line>
                    </svg>
                  }
                  @if (!showPassword) {
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                  }
                </button>
              </div>
              @if (passwordInput.invalid && passwordInput.touched) {
                <small class="error">
                  Password is required
                </small>
              }
            </div>
            @if (error) {
              <div class="error-message">{{ error }}</div>
            }
            <button type="submit" [disabled]="loginForm.invalid || loading" class="btn-primary">
              {{ loading ? 'Signing in...' : 'Sign in' }}
            </button>
          </form>
        }

        @if (step === '2fa') {
          <form (ngSubmit)="onVerify()" #totpForm="ngForm">
            <div class="form-group">
              <label for="totpCode">Authenticator code</label>
              <input
                id="totpCode"
                name="totpCode"
                type="text"
                [(ngModel)]="totpCode"
                required
                pattern="[0-9]{6}"
                maxlength="6"
                #codeInput="ngModel"
                placeholder="123456"
                />
              @if (codeInput.invalid && codeInput.touched) {
                <small class="error">
                  Please enter a valid 6-digit code
                </small>
              }
            </div>
            @if (error) {
              <div class="error-message">{{ error }}</div>
            }
            <button type="submit" [disabled]="totpForm.invalid || loading" class="btn-primary">
              {{ loading ? 'Verifying...' : 'Verify' }}
            </button>
          </form>
        }

        @if (step === 'login') {
          <p class="footer-text">
            Don't have an account? <a routerLink="/register" [queryParams]="redirectUrl ? { redirectUrl: redirectUrl } : {}">Sign up</a>
          </p>
        }

        <div class="legal-links">
          <a href="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy policy</a>
          <span class="separator">&middot;</span>
          <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer">Terms and conditions</a>
        </div>
      </div>
    </div>
    `,
    styles: [`
    .login-container {
      display: flex;
      justify-content: center;
      align-items: center;
      /* the area under the header, not a second 100vh inside it (R-08) */
      min-height: var(--shell-height);
      box-sizing: border-box;
      padding: var(--sp-md);
      background: var(--paper);
    }
    .login-card {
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
    .legal-links {
      text-align: center;
      margin-top: var(--sp-md);
      font-size: var(--fs-sm);
    }
    /* Inline-flex, so the coarse-pointer 44px minimum applies: on its own an inline
       link ignores min-height and these two stood 18px tall (Wave 5 gate). */
    .legal-links a {
      display: inline-flex;
      align-items: center;
      color: var(--muted);
      text-decoration: none;
    }
    .legal-links a:hover {
      color: var(--signal-strong);
      text-decoration: underline;
    }
    .separator {
      margin: 0 var(--sp-sm);
      color: var(--muted);
    }

    @media (max-width: 767px) {
      .login-card { padding: var(--sp-lg); }
      h1 { font-size: var(--fs-xl); }
      .subtitle { font-size: var(--fs-sm); }
    }
  `]
})
export class LoginComponent {
  step: 'login' | '2fa' = 'login';
  username = '';
  password = '';
  showPassword = false;
  totpCode = '';
  tempToken = '';
  error = '';
  loading = false;

  /** Where the guest was before signing in (W5-04); checked by `safeRedirectUrl`. */
  readonly redirectUrl: string | null;

  constructor(private authService: AuthService, private router: Router, route: ActivatedRoute) {
    this.redirectUrl = route.snapshot.queryParamMap.get('redirectUrl');
  }

  private goBack(): void {
    this.router.navigateByUrl(safeRedirectUrl(this.redirectUrl));
  }

  onSubmit(): void {
    this.loading = true;
    this.error = '';
    this.authService.login({ username: this.username, password: this.password }).subscribe({
      next: (res) => {
        if (res.requires2fa && res.tempToken) {
          this.step = '2fa';
          this.tempToken = res.tempToken;
          this.loading = false;
        } else {
          this.goBack();
        }
      },
      error: (err) => {
        this.error = err.error?.message || 'Invalid username or password.';
        this.loading = false;
      }
    });
  }

  onVerify(): void {
    this.loading = true;
    this.error = '';
    this.authService.verifyLogin(this.tempToken, this.totpCode).subscribe({
      next: () => {
        this.goBack();
      },
      error: (err) => {
        // A 429 says how long to wait (H-01d); anything else is a wrong code.
        this.error = err.status === 429 ? (err.error?.message || 'Too many attempts. Try again later.') : 'Invalid authenticator code.';
        this.loading = false;
      }
    });
  }
}
