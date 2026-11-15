import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { Observable, of } from 'rxjs';
import { AuthService } from './auth.service';
import { guestHomeGuard } from './guest-home.guard';

/** Q-L01 (W5-16): members opening `/` go to `/feed`; guests get the landing page. */
describe('guestHomeGuard', () => {
  function run(loggedIn: boolean): boolean | UrlTree {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isLoggedIn: () => of(loggedIn) } },
      ],
    });
    let result: boolean | UrlTree = false;
    TestBed.runInInjectionContext(() =>
      (guestHomeGuard({} as never, {} as never) as Observable<boolean | UrlTree>).subscribe(r => (result = r)));
    return result;
  }

  it('lets a guest see the landing page', () => {
    expect(run(false)).toBeTrue();
  });

  it('sends a signed-in member to the feed', () => {
    const result = run(true);
    expect(result instanceof UrlTree).toBeTrue();
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/feed');
  });
});
