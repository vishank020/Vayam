import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

/** H-02: the session check is one request however many parts of the page ask for it. */
describe('AuthService.checkAuth', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: Router, useValue: {} }],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('shares one request between callers that ask while it is on the wire', () => {
    const seen: unknown[] = [];
    auth.checkAuth().subscribe(u => seen.push(u));
    auth.isLoggedIn().subscribe(v => seen.push(v));
    auth.checkAuth().subscribe(u => seen.push(u));

    http.expectOne(r => r.url.endsWith('/auth/me')).flush({ status: 401 }, { status: 401, statusText: 'Unauthorized' });
    expect(seen).toEqual([null, false, null]);
  });

  it('asks again for a guest once the first answer is in, so a sign-in is seen at once', () => {
    auth.checkAuth().subscribe();
    http.expectOne(r => r.url.endsWith('/auth/me')).flush({}, { status: 401, statusText: 'Unauthorized' });

    let user: unknown;
    auth.checkAuth().subscribe(u => user = u);
    http.expectOne(r => r.url.endsWith('/auth/me')).flush({ id: 'u1', username: 'ada' });
    expect(user).toEqual(jasmine.objectContaining({ username: 'ada' }));
  });

  it('serves a signed-in user from the cache without a request', () => {
    auth.checkAuth().subscribe();
    http.expectOne(r => r.url.endsWith('/auth/me')).flush({ id: 'u1', username: 'ada' });
    let user: unknown;
    auth.checkAuth().subscribe(u => user = u);
    http.expectNone(r => r.url.endsWith('/auth/me'));
    expect(user).toEqual(jasmine.objectContaining({ id: 'u1' }));
  });
});
