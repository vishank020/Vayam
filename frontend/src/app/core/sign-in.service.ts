import { Injectable } from '@angular/core';
import { Router } from '@angular/router';

const FALLBACK = '/feed';
// Returning to one of these after signing in would loop or make no sense.
const AUTH_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email'];

/**
 * The path to return to after signing in (W5-04, R-15). Only a same-origin URL is
 * accepted; anything else (another host, `//host`, `javascript:`) falls back to the feed.
 */
export function safeRedirectUrl(raw: string | null | undefined): string {
  if (!raw) return FALLBACK;
  let url: URL;
  try {
    url = new URL(raw, window.location.origin);
  } catch {
    return FALLBACK;
  }
  if (url.origin !== window.location.origin) return FALLBACK;
  if (AUTH_PATHS.some(p => url.pathname === p || url.pathname.startsWith(p + '/'))) return FALLBACK;
  return url.pathname + url.search + url.hash;
}

/**
 * What happens when a guest tries something that needs an account. On a phone a
 * small sheet explains it and offers Sign in without leaving the page; on a wider
 * screen the guest goes straight to sign-in. Either way they come back here.
 */
@Injectable({ providedIn: 'root' })
export class SignInService {
  /** The action named in the phone sheet ("vote"), or null when it is closed. */
  prompt: string | null = null;

  constructor(private router: Router) {}

  get returnUrl(): string {
    return this.router.url;
  }

  require(action: string): void {
    if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches) {
      this.prompt = action;
    } else {
      this.toLogin();
    }
  }

  toLogin(): void {
    this.prompt = null;
    this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
  }

  close(): void {
    this.prompt = null;
  }
}
