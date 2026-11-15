import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { LoginComponent } from './login.component';
import { AuthService } from '../../../../core/auth.service';

/** W5-04 / R-15: signing in returns to the page the guest came from. */
describe('LoginComponent redirect', () => {
  let auth: jasmine.SpyObj<AuthService>;
  let router: Router;

  function create(redirectUrl: string | null): LoginComponent {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['login', 'verifyLogin']);
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(redirectUrl ? { redirectUrl } : {}) } } },
      ],
    });
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    return TestBed.createComponent(LoginComponent).componentInstance;
  }

  it('returns to redirectUrl after signing in', () => {
    const login = create('/posts/abc?sort=new');
    auth.login.and.returnValue(of({} as any));
    login.onSubmit();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/posts/abc?sort=new');
  });

  it('returns to redirectUrl after the authenticator code', () => {
    const login = create('/c/react');
    auth.login.and.returnValue(of({ requires2fa: true, tempToken: 't' } as any));
    auth.verifyLogin.and.returnValue(of({} as any));
    login.onSubmit();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    login.onVerify();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/c/react');
  });

  it('rejects an off-site redirectUrl and goes to the feed', () => {
    const login = create('https://evil.example/phish');
    auth.login.and.returnValue(of({} as any));
    login.onSubmit();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/feed');
  });

  it('goes to the feed without a redirectUrl', () => {
    const login = create(null);
    auth.login.and.returnValue(of({} as any));
    login.onSubmit();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/feed');
  });
  it('shows how long to wait when the authenticator code is rate limited (H-01d)', () => {
    const login = create(null);
    auth.login.and.returnValue(of({ requires2fa: true, tempToken: 't' } as any));
    login.onSubmit();
    auth.verifyLogin.and.returnValue(throwError(() => ({ status: 429, error: { message: 'Too many attempts. Try again in 42 seconds.' } })));
    login.onVerify();
    expect(login.error).toBe('Too many attempts. Try again in 42 seconds.');
    auth.verifyLogin.and.returnValue(throwError(() => ({ status: 401, error: {} })));
    login.onVerify();
    expect(login.error).toBe('Invalid authenticator code.');
  });

});
