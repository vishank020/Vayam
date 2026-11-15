import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * `/` is the landing page for people who have not joined; a signed-in member opening it
 * goes to their feed instead (Q-L01, decided 2026-11-15; A-22, W5-16).
 */
export const guestHomeGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService).isLoggedIn().pipe(
    map(loggedIn => loggedIn ? router.parseUrl('/feed') : true)
  );
};
