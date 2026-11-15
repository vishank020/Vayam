import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { HomePageComponent } from './home-page.component';
import { PostService } from '../../../../core/post.service';
import { ANONYMITY_NOTE, SIGNED_NOTE } from '../../../../core/anonymity';
import { routes } from '../../../../app.routes';
import { guestHomeGuard } from '../../../../core/guest-home.guard';

/** W5-16 (A-22; L-01…L-09): the landing page, `docs/analysis/L_landing.md` §4–§5. */
const NOW = new Date().toISOString();
const post = (id: string, extra: Record<string, unknown> = {}) => ({
  id, title: 'Title ' + id, content: '**Body** of ' + id, postType: 'GENERAL',
  authorId: 'u1', authorUsername: 'riya', authorDisplayName: 'Riya Kapoor', authorAvatarUrl: null,
  isAnonymous: false, communityId: 'c1', communityName: 'Backend', communitySlug: 'backend',
  createdAt: NOW, updatedAt: NOW, commentCount: 0, ...extra,
});
const anon = { isAnonymous: true, authorId: null, authorUsername: null, authorDisplayName: null };

describe('HomePageComponent', () => {
  let getFeed: jasmine.Spy;
  let fixture: ComponentFixture<HomePageComponent>;

  function render(feed: Observable<unknown>): HTMLElement {
    getFeed = jasmine.createSpy('getFeed').and.returnValue(feed);
    TestBed.configureTestingModule({
      imports: [HomePageComponent],
      providers: [provideRouter([]), { provide: PostService, useValue: { getFeed } }],
    });
    fixture = TestBed.createComponent(HomePageComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }
  const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

  it('asks for the three newest public posts once', () => {
    render(of({ content: [] }));
    expect(getFeed).toHaveBeenCalledOnceWith(0, 3);
  });

  it('switches the specimen byline between signed and anonymous, with aria-pressed', () => {
    const el = render(of({ content: [] }));
    const [signed, anonymous] = Array.from(el.querySelectorAll<HTMLButtonElement>('.switch button'));
    expect(el.querySelector('.switch')?.getAttribute('role')).toBe('group');
    expect(signed.getAttribute('aria-pressed')).toBe('true');
    expect(anonymous.getAttribute('aria-pressed')).toBe('false');
    expect(text(el.querySelector('.specimen .who'))).toBe('Your name');
    expect(text(el.querySelector('.specimen .note'))).toBe(SIGNED_NOTE);

    anonymous.click();
    fixture.detectChanges();
    expect(signed.getAttribute('aria-pressed')).toBe('false');
    expect(anonymous.getAttribute('aria-pressed')).toBe('true');
    expect(text(el.querySelector('.specimen .who'))).toBe('Anonymous');
    // The same sentence the composer shows (Q-L02): readers see "Anonymous", fixed at publish (A-20).
    expect(text(el.querySelector('.specimen .note'))).toBe(ANONYMITY_NOTE);
    expect(el.querySelector('.specimen .note')?.getAttribute('aria-live')).toBe('polite');
  });

  it('shows three recent posts as plain text, with "Anonymous" for an anonymous one', () => {
    const el = render(of({ content: [post('p1'), post('p2', anon), post('p3', { communityName: null })] }));
    const rows = el.querySelectorAll('.recent article');
    expect(rows.length).toBe(3);
    expect(text(rows[0].querySelector('.entry-title'))).toBe('Title p1');
    expect(rows[0].querySelector('.entry-title a')?.getAttribute('href')).toBe('/posts/p1');
    expect(text(rows[0].querySelector('.entry-preview'))).toBe('Body of p1');
    expect(text(rows[0].querySelector('.who'))).toBe('Riya Kapoor');
    expect(text(rows[0].querySelector('.mark'))).toBe('RK');
    expect(text(rows[0].querySelector('.where'))).toBe('Backend');
    expect(text(rows[1].querySelector('.who'))).toBe('Anonymous');
    expect(text(rows[1].querySelector('.mark'))).toBe('?');
    expect(rows[2].querySelector('.where')).toBeNull();
  });

  it('hides "Recently written" on an empty page and on an error, never showing placeholders', () => {
    let el = render(of({ content: [] }));
    expect(el.querySelector('.recent')).toBeNull();

    TestBed.resetTestingModule();
    el = render(throwError(() => new Error('down')));
    expect(el.querySelector('.recent')).toBeNull();
    expect(el.querySelector('#places-title')).not.toBeNull();
  });

  it('offers Join Vayam back to the feed, and reading the feed first', () => {
    const el = render(of({ content: [] }));
    const join = el.querySelector('.actions .btn-join');
    expect(text(join)).toBe('Join Vayam');
    expect(join?.getAttribute('href')).toBe('/register?redirectUrl=%2Ffeed');
    const read = el.querySelector('.actions .text-link');
    expect(text(read)).toBe('Read the feed first');
    expect(read?.getAttribute('href')).toBe('/feed');
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(text(el.querySelector('h1'))).toBe('Vayam means we.');
  });

  it('explains where to start and keeps the legal links in its footer', () => {
    const el = render(of({ content: [] }));
    const places = Array.from(el.querySelectorAll('.places a')).map(a => a.getAttribute('href'));
    expect(places).toEqual(['/feed', '/questions', '/communities']);
    const legal = Array.from(el.querySelectorAll('footer a')).map(a => [text(a), a.getAttribute('href')]);
    expect(legal).toEqual([['Privacy policy', '/privacy-policy'], ['Terms and conditions', '/terms-and-conditions']]);
    expect(text(el.querySelector('footer'))).toContain('v1.0.0');
  });

  it('is the default route, guest-only with the landing chrome, and /feed stays its own route', () => {
    const root = routes.find(r => r.path === '');
    expect(root?.redirectTo).toBeUndefined();
    expect(root?.loadComponent).toBeDefined();
    expect(root?.canActivate).toEqual([guestHomeGuard]);
    expect(root?.data?.['chrome']).toBe('landing');
    expect(routes.some(r => r.path === 'feed')).toBeTrue();
  });
});
