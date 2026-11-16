import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

/**
 * Which shell a route gets (A-19, W5-08), from its `data.chrome`:
 * - `app`: header, sidebar/rail and the phone tab bar.
 * - `focus`: a task with its own way out (chat, composer): no tab bar.
 * - `auth`: sign-in pages: logo-only header, no sidebar, rail or tab bar.
 * - `landing`: the guest landing page at `/` (A-22, W5-16): logo + Sign in, no search,
 *   sidebar, rail or tab bar; the page draws its own footer.
 * `data.flush` drops the page padding so the route can own the whole area (chat).
 */
export type Chrome = 'app' | 'focus' | 'auth' | 'landing';

const CHROMES: readonly Chrome[] = ['focus', 'auth', 'landing'];

export interface ShellState {
  chrome: Chrome;
  flush: boolean;
}

/** The deepest route's shell; a child's data wins over its parent's. */
export function shellOf(root: ActivatedRouteSnapshot): ShellState {
  let route = root;
  while (route.firstChild) {
    route = route.firstChild;
  }
  const chrome = route.data['chrome'];
  return {
    chrome: CHROMES.includes(chrome) ? chrome : 'app',
    flush: route.data['flush'] === true,
  };
}

@Injectable({ providedIn: 'root' })
export class ShellService {
  private readonly state = new BehaviorSubject<ShellState>({ chrome: 'app', flush: false });
  readonly state$ = this.state.asObservable();
  private known = false;

  get current(): ShellState {
    return this.state.value;
  }

  /**
   * False until the first navigation settles. Before that the shell is only a guess
   * (`app`), and drawing it moved `main` 240px when `/` or `/login` resolved to their
   * own chrome: a 0.17 layout shift on desktop (H-02, Lighthouse CLS).
   */
  get resolved(): boolean {
    return this.known;
  }

  set(state: ShellState): void {
    this.known = true;
    const now = this.state.value;
    if (now.chrome !== state.chrome || now.flush !== state.flush) {
      this.state.next(state);
    }
  }
}
