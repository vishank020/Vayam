import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { FeedPageComponent } from './feed-page.component';
import { AuthService } from '../../../../core/auth.service';
import { PostService } from '../../../../core/post.service';

/** W5-09 (R-24): the feed invites members to post and asks guests to sign in first. */
describe('FeedPageComponent prompt', () => {
  const user$ = new BehaviorSubject<unknown>(null);

  function render(): HTMLElement {
    const posts = jasmine.createSpyObj<PostService>('PostService', ['getFeed']);
    posts.getFeed.and.returnValue(of({ content: [], totalPages: 0 }));
    TestBed.configureTestingModule({
      imports: [FeedPageComponent],
      providers: [
        provideRouter([]),
        { provide: PostService, useValue: posts },
        { provide: AuthService, useValue: { currentUser$: user$, checkAuth: () => of(user$.value) } },
      ],
    });
    const fixture = TestBed.createComponent(FeedPageComponent);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  afterEach(() => user$.next(null));

  it('opens the composer for a member', () => {
    user$.next({ id: 'u1', username: 'ada', displayName: 'Ada' });
    const prompt = render().querySelector<HTMLAnchorElement>('.compose-prompt')!;
    expect(prompt.getAttribute('href')).toBe('/posts/new');
    expect(prompt.textContent).toContain('Share something with your communities');
  });

  it('asks a guest to sign in and come back to the feed', () => {
    const el = render();
    const prompt = el.querySelector<HTMLAnchorElement>('.compose-prompt')!;
    expect(prompt.textContent!.trim()).toBe('Sign in to post');
    expect(prompt.getAttribute('href')).toBe('/login?redirectUrl=%2Ffeed');
    expect(el.querySelector('a[href="/posts/new"]')).toBeNull();
  });
});

/** W5-12 (R-23): the type filter lives in the URL and narrows the API call. */
describe('FeedPageComponent type filter', () => {
  function render(type: string | null): { el: HTMLElement; posts: jasmine.SpyObj<PostService> } {
    const posts = jasmine.createSpyObj<PostService>('PostService', ['getFeed']);
    posts.getFeed.and.returnValue(of({ content: [], totalPages: 0 }));
    TestBed.configureTestingModule({
      imports: [FeedPageComponent],
      providers: [
        provideRouter([]),
        { provide: PostService, useValue: posts },
        { provide: AuthService, useValue: { currentUser$: of(null), checkAuth: () => of(null) } },
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(type ? { type } : {})) } },
      ],
    });
    const fixture = TestBed.createComponent(FeedPageComponent);
    fixture.detectChanges();
    return { el: fixture.nativeElement, posts };
  }

  it('asks the API for one type and marks its chip', () => {
    const { el, posts } = render('job');
    expect(posts.getFeed).toHaveBeenCalledWith(0, 20, 'JOB');
    const current = el.querySelector('.type-filter [aria-current="page"]')!;
    expect(current.textContent!.trim()).toBe('Job');
    expect(el.querySelector('.empty')!.textContent).toContain('No Job posts yet.');
  });

  it('treats a missing or unknown type as every type', () => {
    const { el, posts } = render('nonsense');
    expect(posts.getFeed).toHaveBeenCalledWith(0, 20, null);
    expect(el.querySelector('.type-filter [aria-current="page"]')!.textContent!.trim()).toBe('All');
    const hrefs = Array.from(el.querySelectorAll('.type-chip')).map(a => a.getAttribute('href'));
    expect(hrefs).toEqual(['/feed', '/feed?type=general', '/feed?type=achievement', '/feed?type=project', '/feed?type=job']);
  });
});
