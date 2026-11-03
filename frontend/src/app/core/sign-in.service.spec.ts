import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { SignInService, safeRedirectUrl } from './sign-in.service';

/** W5-04 / R-15: sign-in returns to a same-origin page and nowhere else. */
describe('safeRedirectUrl', () => {
  it('keeps a same-origin path with its query and fragment', () => {
    expect(safeRedirectUrl('/posts/abc?sort=new#comments')).toBe('/posts/abc?sort=new#comments');
  });

  it('accepts an absolute URL on this origin', () => {
    expect(safeRedirectUrl(`${window.location.origin}/c/react`)).toBe('/c/react');
  });

  it('rejects other origins, protocol-relative and scheme URLs', () => {
    for (const raw of ['https://evil.example/posts/1', '//evil.example/x', '/\\evil.example', 'javascript:alert(1)', 'data:text/html,hi']) {
      expect(safeRedirectUrl(raw)).withContext(raw).toBe('/feed');
    }
  });

  it('falls back to the feed when missing or pointing at an auth page', () => {
    expect(safeRedirectUrl(null)).toBe('/feed');
    expect(safeRedirectUrl('')).toBe('/feed');
    expect(safeRedirectUrl('/login?redirectUrl=%2Fposts%2F1')).toBe('/feed');
    expect(safeRedirectUrl('/register')).toBe('/feed');
  });
});

describe('SignInService', () => {
  let service: SignInService;
  let router: Router;

  function setPhone(phone: boolean): void {
    spyOn(window, 'matchMedia').and.returnValue({ matches: phone } as MediaQueryList);
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    service = TestBed.inject(SignInService);
    router = TestBed.inject(Router);
    spyOnProperty(router, 'url').and.returnValue('/posts/abc');
    spyOn(router, 'navigate').and.resolveTo(true);
  });

  it('asks on a phone instead of leaving the page', () => {
    setPhone(true);
    service.require('vote');
    expect(service.prompt).toBe('vote');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('goes to sign-in with the current page on a wide screen', () => {
    setPhone(false);
    service.require('vote');
    expect(service.prompt).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { redirectUrl: '/posts/abc' } });
  });
});
