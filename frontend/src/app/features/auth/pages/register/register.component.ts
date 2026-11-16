import { Component } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../../../core/auth.service';
import { safeRedirectUrl } from '../../../../core/sign-in.service';

@Component({
    selector: 'app-register',
    imports: [FormsModule, RouterLink],
    template: `
    <div class="register-container">
      <div class="register-card">
        <h1>Sign up</h1>
        <p class="subtitle">Write as yourself, or as no one in particular.</p>

        <form (ngSubmit)="onSubmit()" #registerForm="ngForm">
          <div class="form-group">
            <label for="username">Username</label>
            <input
              id="username"
              name="username"
              [(ngModel)]="username"
              required
              minlength="3"
              #usernameInput="ngModel"
              placeholder="Choose a username"
              />
            @if (usernameInput.invalid && usernameInput.touched) {
              <small class="error">
                Username must be at least 3 characters
              </small>
            }
          </div>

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

          <div class="form-group">
            <label for="password">Password</label>
            <div class="password-field">
              <input
                id="password"
                name="password"
                [type]="showPassword ? 'text' : 'password'"
                [(ngModel)]="password"
                required
                pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&._#\\\\-]).{8,100}$"
                #passwordInput="ngModel"
                placeholder="Create a password"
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
                Password must be 8-100 characters and contain at least one uppercase, lowercase, digit, and special character (&#64;$!%*?&._#-).
              </small>
            }
          </div>

          <div class="form-group">
            <label for="displayName">Display name (optional)</label>
            <input
              id="displayName"
              name="displayName"
              [(ngModel)]="displayName"
              placeholder="How others see you"
              />
          </div>

          <div class="legal-consent">
            <label class="checkbox-label">
              <input
                type="checkbox"
                name="acceptedTerms"
                [(ngModel)]="acceptedTerms"
                #acceptedTermsInput="ngModel"
                required
                />
              <span>
                I have read and agree to the
                <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer" (click)="$event.stopPropagation()">Terms and conditions</a>
                and
                <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" (click)="$event.stopPropagation()">Privacy policy</a>
              </span>
            </label>
            @if (showConsentError) {
              <small class="error">
                Please accept the terms and conditions and the privacy policy to continue.
              </small>
            }
          </div>

          <p class="legal-disclaimer">
            By signing up, you agree to our
            <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer">terms and conditions</a>
            and acknowledge that you have read our
            <a href="/privacy-policy" target="_blank" rel="noopener noreferrer">privacy policy</a>.
          </p>

          @if (error) {
            <div class="error-message">{{ error }}</div>
          }

          <button type="submit" [disabled]="registerForm.invalid || loading || !acceptedTerms" class="btn-primary">
            {{ loading ? 'Signing up…' : 'Sign up' }}
          </button>
        </form>

        <p class="footer-text">
          Already have an account? <a routerLink="/login" [queryParams]="redirectUrl ? { redirectUrl: redirectUrl } : {}">Sign in</a>
        </p>
      </div>
    </div>
    `,
    styles: [`
    .register-container {
      display: flex;
      justify-content: center;
      align-items: center;
      /* the area under the header, not a second 100vh inside it (R-08) */
      min-height: var(--shell-height);
      box-sizing: border-box;
      padding: var(--sp-md);
      background: var(--paper);
    }
    .register-card {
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
    .legal-consent {
      margin: var(--sp-lg) 0 var(--sp-sm);
    }
    .checkbox-label {
      display: flex;
      align-items: flex-start;
      gap: var(--sp-sm);
      font-size: var(--fs-sm);
      color: var(--ink);
      cursor: pointer;
      line-height: 1.4;
    }
    .checkbox-label input[type="checkbox"] {
      width: auto;
      margin-top: var(--sp-xs);
      flex-shrink: 0;
    }
    .checkbox-label a {
      color: var(--signal);
      text-decoration: none;
      font-weight: 500;
    }
    .checkbox-label a:hover {
      text-decoration: underline;
    }
    .legal-disclaimer {
      font-size: var(--fs-xs);
      color: var(--muted);
      margin: var(--sp-sm) 0 var(--sp-md);
      line-height: 1.4;
    }
    /* Underlined at rest: in a sentence, colour alone does not mark a link (WCAG 1.4.1, H-02). */
    .legal-disclaimer a {
      color: var(--signal);
      text-decoration: underline;
      text-underline-offset: 2px;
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
  `]
})
export class RegisterComponent {
  username = '';
  email = '';
  password = '';
  showPassword = false;
  displayName = '';
  acceptedTerms = false;
  error = '';
  loading = false;
  submitted = false;

  /** Set when a guest came from a page (W5-04); they go back there instead of their profile. */
  readonly redirectUrl: string | null;

  constructor(private authService: AuthService, private router: Router, route: ActivatedRoute) {
    this.redirectUrl = route.snapshot.queryParamMap.get('redirectUrl');
  }

  get showConsentError(): boolean {
    return this.submitted && !this.acceptedTerms;
  }

  onSubmit(): void {
    this.submitted = true;
    if (!this.acceptedTerms) return;

    this.loading = true;
    this.error = '';
    this.authService.register({
      username: this.username,
      email: this.email,
      password: this.password,
      displayName: this.displayName || undefined,
      acceptedTerms: true
    }).subscribe({
      next: () => {
        this.router.navigateByUrl(this.redirectUrl ? safeRedirectUrl(this.redirectUrl) : '/profile');
      },
      error: (err) => {
        this.error = err.error?.error || 'Registration failed. Please try again.';
        this.loading = false;
      }
    });
  }
}
