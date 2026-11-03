import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { BehaviorSubject, of } from 'rxjs';
import { PostCardComponent } from './post-card.component';
import { PostActionBarComponent } from './post-action-bar.component';
import { AuthService } from '../../core/auth.service';
import { PostService } from '../../core/post.service';
import { SignInService } from '../../core/sign-in.service';
import { plainPreview } from '../../core/plain-preview';
import { countWithReplies } from '../../features/comment/comment-list/comment-list.component';

/** W5-06 (R-17, R-18, R-19, R-21): one card and action bar for every post list. */
const post = (over: Record<string, unknown> = {}) => ({
  id: 'p1', title: 'A title', content: '## Heading\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\ncode\n```',
  postType: 'PROJECT', authorId: 'u2', authorUsername: 'ada', authorDisplayName: 'Ada', authorAvatarUrl: null,
  isAnonymous: false, communityId: 'c1', communityName: 'Rust', communitySlug: 'rust',
  createdAt: new Date(Date.now() - 3600_000).toISOString(), updatedAt: new Date(Date.now() - 3600_000).toISOString(),
  commentCount: 5, upvoteCount: 2, downvoteCount: 1, userVote: 1, mediaUrls: [], isSaved: false, isPinned: false,
  ...over,
}) as any;

describe('plainPreview', () => {
  it('turns Markdown into one line of text, never a table or code block', () => {
    expect(plainPreview('## Heading\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\ncode\n```')).toBe('Heading a b 1 2 code');
    expect(plainPreview('**bold** and [a link](https://x.io)')).toBe('bold and a link');
  });

  it('cuts long text with an ellipsis', () => {
    expect(plainPreview('word '.repeat(100), 20)).toBe('word word word word…');
  });
});

describe('countWithReplies', () => {
  it('counts replies at every depth', () => {
    expect(countWithReplies([{ replies: [{ replies: [{}] }, {}] }, {}] as any)).toBe(5);
  });
});

const metaParts = (el: HTMLElement) =>
  Array.from(el.querySelector('.meta-line')!.children).map(c => c.textContent!.trim());

describe('PostCardComponent', () => {
  let fixture: ComponentFixture<PostCardComponent>;
  const user$ = new BehaviorSubject<unknown>(null);

  function render(p = post(), showCommunity = true): HTMLElement {
    TestBed.configureTestingModule({
      imports: [PostCardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser$: user$, checkAuth: () => of(user$.value) } },
        { provide: PostService, useValue: jasmine.createSpyObj('PostService', ['votePost', 'savePost', 'unsavePost']) },
      ],
    });
    fixture = TestBed.createComponent(PostCardComponent);
    fixture.componentInstance.post = p;
    fixture.componentInstance.showCommunity = showCommunity;
    fixture.componentInstance.ngOnChanges();
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('keeps the meta on one line: author, time, community', () => {
    const el = render();
    expect(metaParts(el)).toEqual(['u/ada', '·', '1h ago', '·', 'c/rust']);
  });

  it('leaves the community out inside the community, with no empty separator', () => {
    const el = render(post(), false);
    expect(metaParts(el)).toEqual(['u/ada', '·', '1h ago']);
  });

  it('shows an anonymous author without a profile link', () => {
    const el = render(post({ isAnonymous: true, authorUsername: null }));
    expect(el.querySelector('.meta-author')!.textContent).toContain('Anonymous');
    expect(el.querySelector('a.avatar')).toBeNull();
  });

  it('makes the title the link to the post and the preview plain text', () => {
    const el = render();
    expect(el.querySelector('a.title')!.getAttribute('href')).toBe('/posts/p1');
    expect(el.querySelector('.body-preview')!.textContent).toBe('Heading a b 1 2 code');
    expect(el.querySelector('.body-preview table, .body-preview h2')).toBeNull();
  });
});

describe('PostActionBarComponent', () => {
  let fixture: ComponentFixture<PostActionBarComponent>;
  let posts: jasmine.SpyObj<PostService>;
  let signIn: jasmine.SpyObj<SignInService>;
  const user$ = new BehaviorSubject<unknown>(null);

  function render(signedIn: boolean): HTMLElement {
    user$.next(signedIn ? { id: 'u1' } : null);
    posts = jasmine.createSpyObj<PostService>('PostService', ['votePost', 'savePost', 'unsavePost']);
    posts.votePost.and.returnValue(of(undefined as any));
    signIn = jasmine.createSpyObj<SignInService>('SignInService', ['require']);
    TestBed.configureTestingModule({
      imports: [PostActionBarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser$: user$ } },
        { provide: PostService, useValue: posts },
        { provide: SignInService, useValue: signIn },
      ],
    });
    fixture = TestBed.createComponent(PostActionBarComponent);
    fixture.componentInstance.post = post();
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('names every action with its count and reports toggles', () => {
    const el = render(true);
    const like = el.querySelector('[aria-label^="Like"]')!;
    expect(like.getAttribute('aria-label')).toBe('Like, 2 likes');
    expect(like.getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('[aria-label^="Dislike"]')!.getAttribute('aria-label')).toBe('Dislike, 1 dislike');
    expect(el.querySelector('[aria-label="5 comments"]')!.getAttribute('href')).toBe('/posts/p1#comments');
    expect(el.querySelector('[aria-label="Save"]')!.getAttribute('aria-pressed')).toBe('false');
    expect(el.querySelector('[aria-label="Share"]')).not.toBeNull();
  });

  it('asks a guest to sign in instead of voting', () => {
    const el = render(false);
    (el.querySelector('[aria-label^="Dislike"]') as HTMLButtonElement).click();
    expect(signIn.require).toHaveBeenCalledWith('vote');
    expect(posts.votePost).not.toHaveBeenCalled();
  });

  it('votes for a signed-in user and updates the label', () => {
    const el = render(true);
    (el.querySelector('[aria-label^="Like"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(posts.votePost).toHaveBeenCalledWith('p1', 0);
    expect(el.querySelector('[aria-label^="Like"]')!.getAttribute('aria-label')).toBe('Like, 1 like');
  });
});
