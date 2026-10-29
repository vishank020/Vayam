import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="login-container">
      <div class="login-card">
        <h1 *ngIf="step === 'login'">Welcome Back</h1>
        <p class="subtitle" *ngIf="step === 'login'">Sign in to your account</p>
        
        <h1 *ngIf="step === '2fa'">Two-Factor Authentication</h1>
        <p class="subtitle" *ngIf="step === '2fa'">Enter the 6-digit code from your authenticator app</p>

        <form *ngIf="step === 'login'" (ngSubmit)="onSubmit()" #loginForm="ngForm">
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
            <small *ngIf="usernameInput.invalid && usernameInput.touched" class="error">
              Username is required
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
                #passwordInput="ngModel"
                placeholder="Enter your password"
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
              Password is required
            </small>
          </div>

          <div *ngIf="error" class="error-message">{{ error }}</div>

          <button type="submit" [disabled]="loginForm.invalid || loading" class="btn-primary">
            {{ loading ? 'Signing in...' : 'Sign In' }}
          </button>
        </form>

        <form *ngIf="step === '2fa'" (ngSubmit)="onVerify()" #totpForm="ngForm">
          <div class="form-group">
            <label for="totpCode">Authenticator Code</label>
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
            <small *ngIf="codeInput.invalid && codeInput.touched" class="error">
              Please enter a valid 6-digit code
            </small>
          </div>

          <div *ngIf="error" class="error-message">{{ error }}</div>

          <button type="submit" [disabled]="totpForm.invalid || loading" class="btn-primary">
            {{ loading ? 'Verifying...' : 'Verify' }}
          </button>
        </form>

        <p class="footer-text" *ngIf="step === 'login'">
          Don't have an account? <a routerLink="/register">Create one</a>
        </p>

        <div class="legal-links">
          <a href="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
          <span class="separator">&middot;</span>
          <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer">Terms &amp; Conditions</a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background: var(--bg-main);
    }
    .login-card {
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
    .legal-links {
      text-align: center;
      margin-top: var(--sp-md);
      font-size: var(--fs-sm);
    }
    .legal-links a {
      color: var(--text-muted);
      text-decoration: none;
    }
    .legal-links a:hover {
      color: var(--accent-hover);
      text-decoration: underline;
    }
    .separator {
      margin: 0 var(--sp-sm);
      color: var(--text-muted);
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

  constructor(private authService: AuthService, private router: Router) {}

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
          this.router.navigate(['/feed']);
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
        this.router.navigate(['/feed']);
      },
      error: (err) => {
        this.error = 'Invalid authenticator code.';
        this.loading = false;
      }
    });
  }
}
