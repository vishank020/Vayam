import { ActivatedRouteSnapshot, Route } from '@angular/router';
import { ShellService, shellOf } from './shell.service';
import { routes } from '../app.routes';

/** W5-08 (A-19; R-05, R-08): focused tasks and sign-in pages get their own shell. */
const snapshot = (data: Record<string, unknown>, child?: ActivatedRouteSnapshot) =>
  ({ data, firstChild: child ?? null }) as unknown as ActivatedRouteSnapshot;

const dataOf = (path: string) => (routes.find((r: Route) => r.path === path)!.data ?? {}) as Record<string, unknown>;

describe('shellOf', () => {
  it('reads the deepest route, and defaults to the app shell', () => {
    expect(shellOf(snapshot({}))).toEqual({ chrome: 'app', flush: false });
    expect(shellOf(snapshot({ chrome: 'auth' }, snapshot({ chrome: 'focus', flush: true }))))
      .toEqual({ chrome: 'focus', flush: true });
    expect(shellOf(snapshot({ chrome: 'something-else' })).chrome).toBe('app');
  });
});

describe('route shells', () => {
  it('gives every sign-in page the auth shell', () => {
    for (const path of ['login', 'register', 'forgot-password', 'reset-password', 'verify-email']) {
      expect(dataOf(path)['chrome']).withContext(path).toBe('auth');
    }
  });

  it('runs the conversation and the composers without the tab bar', () => {
    expect(dataOf('dm/:id')).toEqual(jasmine.objectContaining({ chrome: 'focus', flush: true }));
    for (const path of ['posts/new', 'posts/:id/edit', 'questions/new']) {
      expect(dataOf(path)['chrome']).withContext(path).toBe('focus');
    }
  });

  it('gives the landing page its own chrome (A-22, W5-16)', () => {
    expect(dataOf('')['chrome']).toBe('landing');
    expect(shellOf(snapshot({ chrome: 'landing' })).chrome).toBe('landing');
  });

  it('keeps the places in the app shell', () => {
    for (const path of ['feed', 'communities', 'questions', 'dm', 'posts/:id', 'search']) {
      expect(dataOf(path)['chrome']).withContext(path).toBeUndefined();
    }
  });
});

describe('ShellService', () => {
  it('emits only when the shell changes', () => {
    const shell = new ShellService();
    const seen: string[] = [];
    shell.state$.subscribe(s => seen.push(s.chrome));
    shell.set({ chrome: 'app', flush: false });
    shell.set({ chrome: 'auth', flush: false });
    shell.set({ chrome: 'auth', flush: false });
    expect(seen).toEqual(['app', 'auth']);
    expect(shell.current.chrome).toBe('auth');
  });

  it('is unresolved until the first route sets it, so the guessed shell is never drawn (H-02)', () => {
    const shell = new ShellService();
    expect(shell.resolved).toBeFalse();
    shell.set({ chrome: 'app', flush: false });
    expect(shell.resolved).toBeTrue();
    expect(shell.current).toEqual({ chrome: 'app', flush: false });
  });
});
