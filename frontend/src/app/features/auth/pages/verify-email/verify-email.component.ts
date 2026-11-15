import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AuthService } from '../../../../core/auth.service';

@Component({
    selector: 'app-verify-email',
    imports: [RouterLink],
    template: `
    <div class="verify-container">
      <div class="verify-card">
        <h1>Verify email</h1>

        @if (loading) {
          <div class="loading-state">
            <div class="spinner"></div>
            <p>Verifying your email...</p>
          </div>
        }

        @if (!loading && verified) {
          <div class="success-message">
            Email verified!
            <a routerLink="/login" class="success-link">Welcome back.</a>
            <a routerLink="/feed" class="success-link">Browse the community</a>
          </div>
        }

        @if (!loading && error) {
          <div class="error-message">{{ error }}</div>
        }

        @if (!loading) {
          <p class="footer-text">
            <a routerLink="/login">&larr; Back to sign in</a>
          </p>
        }
      </div>
    </div>
    `,
    styles: [`
    .verify-container {
      display: flex;
      justify-content: center;
      align-items: center;
      /* the area under the header, not a second 100vh inside it (R-08) */
      min-height: var(--shell-height);
      box-sizing: border-box;
      padding: var(--sp-md);
      background: var(--paper);
    }
    .verify-card {
      background: var(--surface);
      border: 1px solid var(--rule);
      padding: var(--sp-2xl);
      border-radius: var(--r-soft);
      width: 100%;
      max-width: var(--container-narrow);
      text-align: center;
    }
    h1 {
      margin: 0 0 var(--sp-lg);
      font-size: var(--fs-2xl);
      color: var(--ink);
    }
    .loading-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--sp-md);
      color: var(--muted);
    }
    .spinner {
      width: 32px;
      height: 32px;
      border: 3px solid var(--rule);
      border-top-color: var(--signal);
      border-radius: var(--r-round);
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .success-message {
      background: var(--success-surface);
      color: var(--success-strong);
      padding: var(--sp-lg);
      border-radius: var(--r-soft);
      margin-bottom: var(--sp-md);
      font-size: var(--fs-lg);
      font-weight: 600;
      display: flex;
      flex-direction: column;
      gap: var(--sp-md);
    }
    .success-link {
      color: var(--signal);
      text-decoration: none;
      font-weight: 500;
      font-size: var(--fs-base);
    }
    .success-link:hover {
      text-decoration: underline;
    }
    .error-message {
      background: var(--danger-surface);
      color: var(--danger-strong);
      padding: var(--sp-md);
      border-radius: var(--r-soft);
      margin-bottom: var(--sp-md);
      font-size: var(--fs-base);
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
      .verify-card { padding: var(--sp-lg); }
      h1 { font-size: var(--fs-xl); }
    }
  `]
})
export class VerifyEmailComponent implements OnInit {
  loading = true;
  verified = false;
  error = '';

  constructor(
    private authService: AuthService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const token = params['token'];
      if (!token) {
        this.loading = false;
        this.error = 'Invalid verification link. No token provided.';
        return;
      }
      this.authService.verifyEmail(token).subscribe({
        next: () => {
          this.verified = true;
          this.loading = false;
        },
        error: (err) => {
          this.error = err.error?.message || 'Verification failed. The link may have expired.';
          this.loading = false;
        }
      });
    });
  }
}
