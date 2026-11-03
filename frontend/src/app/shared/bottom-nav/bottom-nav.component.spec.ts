import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { BottomNavComponent } from './bottom-nav.component';
import { AuthService } from '../../core/auth.service';
import { DmService } from '../../core/dm.service';

/** W5-07 (A-19, R-06): the phone tab bar is labelled, guest-aware and carries the Messages count. */
describe('BottomNavComponent', () => {
  let fixture: ComponentFixture<BottomNavComponent>;
  const user$ = new BehaviorSubject<unknown>(null);
  const unread$ = new BehaviorSubject<number>(0);

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      imports: [BottomNavComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser$: user$ } },
        { provide: DmService, useValue: { unreadCount$: unread$ } },
      ],
    });
    fixture = TestBed.createComponent(BottomNavComponent);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  const labels = (el: HTMLElement) =>
    Array.from(el.querySelectorAll('.nav-tab .tab-label')).map(l => l.textContent!.trim());

  afterEach(() => { user$.next(null); unread$.next(0); });

  it('gives guests Feed, Communities, Q&A and Sign in back to the current page', () => {
    const el = render();
    expect(labels(el)).toEqual(['Feed', 'Communities', 'Q&A', 'Sign in']);
    const signIn = el.querySelector<HTMLAnchorElement>('a[href^="/login"]')!;
    expect(signIn.getAttribute('href')).toContain('redirectUrl=');
    expect(el.querySelector('a[href="/dm"]')).toBeNull();
  });

  it('gives members Messages and You, and no Menu tab', () => {
    user$.next({ id: 'u1', username: 'ada' });
    const el = render();
    expect(labels(el)).toEqual(['Feed', 'Communities', 'Q&A', 'Messages', 'You']);
    expect(el.querySelector('button')).toBeNull();
  });

  it('shows the unread count on Messages and names it', () => {
    user$.next({ id: 'u1', username: 'ada' });
    unread$.next(3);
    const el = render();
    const dm = el.querySelector<HTMLAnchorElement>('a[href="/dm"]')!;
    expect(dm.querySelector('.tab-badge')!.textContent!.trim()).toBe('3');
    expect(dm.getAttribute('aria-label')).toBe('Messages, 3 unread');

    unread$.next(120);
    fixture.detectChanges();
    expect(dm.querySelector('.tab-badge')!.textContent!.trim()).toBe('99+');

    unread$.next(0);
    fixture.detectChanges();
    expect(dm.querySelector('.tab-badge')).toBeNull();
    expect(dm.getAttribute('aria-label')).toBeNull();
  });
});
