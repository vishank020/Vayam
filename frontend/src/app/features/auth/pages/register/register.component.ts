import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../../core/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="register-container">
      <div class="register-card">
        <h1>Create Account</h1>
        <p class="subtitle">Join the community platform</p>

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
            <small *ngIf="usernameInput.invalid && usernameInput.touched" class="error">
              Username must be at least 3 characters
            </small>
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
            <small *ngIf="emailInput.invalid && emailInput.touched" class="error">
              A valid email is required
            </small>
          </div>

          <div class="form-group">
            <label for="password">Password</label>
            <div style="position: relative; display: flex; align-items: center;">
              <input
                id="password"
                name="password"
                [type]="showPassword ? 'text' : 'password'"
                [(ngModel)]="password"
                required
                pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&._#\\\\-]).{8,100}$"
                #passwordInput="ngModel"
                placeholder="Create a password"
                style="padding-right: 2.5rem; width: 100%;"
              />
              <button type="button" (click)="showPassword = !showPassword"
                      style="position: absolute; right: 0.75rem; background: none; border: none; cursor: pointer; color: var(--text-muted); display: flex; align-items: center; padding: 0;">
                <svg *ngIf="showPassword" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                </svg>
                <svg *ngIf="!showPassword" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </button>
            </div>
            <small *ngIf="passwordInput.invalid && passwordInput.touched" class="error">
              Password must be 8-100 characters and contain at least one uppercase, lowercase, digit, and special character (&#64;$!%*?&._#-).
            </small>
          </div>

          <div class="form-group">
            <label for="displayName">Display Name (optional)</label>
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
                <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer" (click)="$event.stopPropagation()">Terms &amp; Conditions</a>
                and
                <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" (click)="$event.stopPropagation()">Privacy Policy</a>
              </span>
            </label>
            <small *ngIf="showConsentError" class="error">
              Please accept the Terms &amp; Conditions and Privacy Policy to continue.
            </small>
          </div>

          <p class="legal-disclaimer">
            By creating an account, you agree to our
            <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer">Terms &amp; Conditions</a>
            and acknowledge that you have read our
            <a href="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.
          </p>

          <div *ngIf="error" class="error-message">{{ error }}</div>

          <button type="submit" [disabled]="registerForm.invalid || loading || !acceptedTerms" class="btn-primary">
            {{ loading ? 'Creating account...' : 'Create Account' }}
          </button>
        </form>

        <p class="footer-text">
          Already have an account? <a routerLink="/login">Sign in</a>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .register-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background: var(--bg-main);
    }
    .register-card {
      background: var(--bg-elevated);
      border: 1px solid var(--border-color);
      padding: var(--sp-2xl);
      border-radius: var(--r-soft);
      width: 100%;
      max-width: var(--container-narrow);
    }
    h1 {
      margin: 0 0 var(--sp-xs);
      font-size: var(--fs-2xl);
      color: var(--text-main);
    }
    .subtitle {
      color: var(--text-muted);
      margin-bottom: var(--sp-lg);
    }
    .form-group {
      margin-bottom: var(--sp-md);
    }
    label {
      display: block;
      margin-bottom: var(--sp-sm);
      font-weight: 500;
      color: var(--text-main);
    }
    input {
      width: 100%;
      padding: var(--sp-sm) var(--sp-md);
      border: 1px solid var(--border-color);
      border-radius: var(--r-soft);
      font-size: var(--fs-base);
      box-sizing: border-box;
    }
    input:focus {
      border-color: var(--primary);
    }
    .error {
      color: #e74c3c;
      font-size: var(--fs-sm);
      margin-top: var(--sp-xs);
      display: block;
    }
    .error-message {
      background: #fde8e8;
      color: #c0392b;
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
      gap: 0.6rem;
      font-size: var(--fs-sm);
      color: var(--text-main);
      cursor: pointer;
      line-height: 1.4;
    }
    .checkbox-label input[type="checkbox"] {
      width: auto;
      margin-top: var(--sp-xs);
      flex-shrink: 0;
    }
    .checkbox-label a {
      color: var(--accent-color);
      text-decoration: none;
      font-weight: 500;
    }
    .checkbox-label a:hover {
      text-decoration: underline;
    }
    .legal-disclaimer {
      font-size: var(--fs-xs);
      color: var(--text-muted);
      margin: var(--sp-sm) 0 var(--sp-md);
      line-height: 1.4;
    }
    .legal-disclaimer a {
      color: var(--accent-color);
      text-decoration: none;
    }
    .legal-disclaimer a:hover {
      text-decoration: underline;
    }
    .btn-primary {
      width: 100%;
      padding: var(--sp-md);
      background: var(--primary);
      color: white;
      border: none;
      border-radius: var(--r-soft);
      font-size: var(--fs-base);
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
    }
    .btn-primary:hover:not(:disabled) {
      background: #3a5ce5;
    }
    .btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .footer-text {
      text-align: center;
      margin-top: var(--sp-lg);
      color: var(--text-muted);
    }
    .footer-text a {
      color: var(--accent-color);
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

  constructor(private authService: AuthService, private router: Router) {}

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
        this.router.navigate(['/profile']);
      },
      error: (err) => {
        this.error = err.error?.error || 'Registration failed. Please try again.';
        this.loading = false;
      }
    });
  }
}
