import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PostService, FeedPostResponse } from '../../../../core/post.service';
import { ToastService } from '../../../../core/toast.service';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';
import { PostCardComponent } from '../../../../shared/components/post-card.component';
import { AuthService } from '../../../../core/auth.service';
import { POST_TYPES } from '../../../../core/post-types';

@Component({
    selector: 'app-feed-page',
    imports: [CommonModule, RouterLink, PostSkeletonComponent, PostCardComponent],
    template: `
    <div class="feed-page">
      <!-- The way into the composer from the feed (R-24); guests are asked to sign in first. -->
      @if (authService.currentUser$ | async; as user) {
        <a routerLink="/posts/new" class="compose-prompt">
          <span class="compose-avatar" aria-hidden="true">{{ (user.displayName || user.username || '?').charAt(0).toUpperCase() }}</span>
          <span>Share something with your communities…</span>
        </a>
      } @else {
        <a routerLink="/login" [queryParams]="{ redirectUrl: '/feed' }" class="compose-prompt compose-prompt--guest">Sign in to post</a>
      }

      <!-- Type filter on the API's ?type= (R-23). Links, so the choice lives in the URL. -->
      <nav class="type-filter" aria-label="Post type">
        <a class="type-chip" routerLink="/feed" [queryParams]="{ type: null }" [class.selected]="!type" [attr.aria-current]="!type ? 'page' : null">All</a>
        @for (t of POST_TYPES; track t) {
          <a class="type-chip" routerLink="/feed" [queryParams]="{ type: t.value.toLowerCase() }"
          [class.selected]="type === t.value" [attr.aria-current]="type === t.value ? 'page' : null">{{ t.label }}</a>
        }
      </nav>

      @if (loading) {
        <app-post-skeleton [count]="8"></app-post-skeleton>
      }
      @if (!loading && posts.length === 0 && !feedError) {
        <div class="empty">
          {{ typeLabel ? 'No ' + typeLabel + ' posts yet.' : 'No posts yet.' }}
        </div>
      }

      @if (feedError) {
        <div class="feed-error">
          <p>Could not load posts.</p>
          <button (click)="loadFeed()">Try again</button>
        </div>
      }

      @if (!loading && !feedError) {
        <div class="post-list">
          @for (post of posts; track trackById($index, post)) {
            <app-post-card
              [post]="post"
              (deleteRequested)="onPostDeleted(post)"
              (hidden)="onPostHidden(post)">
            </app-post-card>
          }
        </div>
      }

      @if (!loading && !feedError && page < totalPages - 1) {
        <div class="show-more">
          <button type="button" (click)="showMore()" [disabled]="loadingMore">{{ loadingMore ? 'Loading…' : 'Show more' }}</button>
        </div>
      }
    </div>
    `,
    styles: [`
    .feed-page { max-width: var(--container-feed); margin: 0 auto; padding: var(--sp-lg) var(--sp-md); }

    .loading, .empty { color: var(--muted); font-size: var(--fs-base); padding: var(--sp-2xl) 0; text-align: center; }
    .empty a { color: var(--ink); text-decoration: underline; font-weight: 500; }
    .feed-error { text-align: center; padding: var(--sp-2xl) var(--sp-md); color: var(--muted); }
    .feed-error button { margin-top: var(--sp-md); padding: var(--sp-sm) var(--sp-lg); border-radius: var(--r-soft); background: var(--signal); color: var(--paper); border: none; cursor: pointer; font-size: var(--fs-sm); font-weight: 600; }

    .post-list { display: flex; flex-direction: column; }

    .type-filter {
      display: flex;
      gap: var(--sp-sm);
      margin-bottom: var(--sp-md);
      overflow-x: auto;
      scrollbar-width: none;
    }
    .type-filter::-webkit-scrollbar { display: none; }
    .type-chip {
      flex: none;
      display: inline-flex;
      align-items: center;
      min-height: 36px;
      padding: 0 var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-round);
      color: var(--ink);
      font-size: var(--fs-sm);
      font-weight: 500;
      text-decoration: none;
      white-space: nowrap;
    }
    .type-chip:hover { border-color: var(--ink); }
    .type-chip.selected { background: var(--ink); border-color: var(--ink); color: var(--paper); }
    @media (pointer: coarse) { .type-chip { min-height: 44px; } }

    .compose-prompt {
      display: flex;
      align-items: center;
      gap: var(--sp-sm);
      min-height: 44px;
      padding: var(--sp-sm) var(--sp-md);
      margin-bottom: var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-round);
      color: var(--muted);
      font-size: var(--fs-base);
      text-decoration: none;
    }
    .compose-prompt:hover { border-color: var(--ink); color: var(--ink); }
    .compose-prompt--guest { justify-content: center; color: var(--ink); font-weight: 600; }
    .compose-avatar {
      flex: none;
      width: 28px;
      height: 28px;
      border-radius: var(--r-round);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--signal);
      color: var(--on-signal);
      font-size: var(--fs-xs);
      font-weight: 700;
    }

    @media (min-width: 768px) and (max-width: 1023px) {
      .feed-page { padding: var(--sp-md) var(--sp-lg); }
    }
    /* One gutter on phones: main's 16px, not a second one inside it (R-09). */
    @media (max-width: 767px) {
      .feed-page { padding: 0; }
    }
  `]
})
export class FeedPageComponent implements OnInit {
  posts: FeedPostResponse[] = [];
  loading = false;
  loadingMore = false;
  feedError = false;
  page = 0;
  totalPages = 0;
  readonly POST_TYPES = POST_TYPES;
  /** The API value (GENERAL…JOB) from `?type=`, or null for every type. */
  type: string | null = null;
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private postService: PostService,
    private toastService: ToastService,
    public authService: AuthService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    // Each change of ?type= reloads from page 0; an unknown value means every type.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const wanted = (params.get('type') || '').toUpperCase();
      this.type = POST_TYPES.some(t => t.value === wanted) ? wanted : null;
      this.loadFeed();
    });
  }

  get typeLabel(): string | null {
    return POST_TYPES.find(t => t.value === this.type)?.label ?? null;
  }

  trackById(_: number, post: FeedPostResponse): string {
    return post.id;
  }

  onPostDeleted(post: FeedPostResponse): void {
    const idx = this.posts.indexOf(post);
    if (idx === -1) return;
    this.posts.splice(idx, 1);

    this.toastService.showUndo('Post deleted.', () => {
      this.posts.splice(idx, 0, post);
    }, () => {
      this.postService.deletePost(post.id).subscribe({
        error: () => {
          this.posts.splice(idx, 0, post);
          this.toastService.showError('Could not delete post.');
        }
      });
    });
  }

  onPostHidden(post: FeedPostResponse): void {
    const idx = this.posts.indexOf(post);
    if (idx === -1) return;
    this.posts.splice(idx, 1);

    this.toastService.showUndo('Post hidden from feed.', () => {
      this.posts.splice(idx, 0, post);
    });
  }

  loadFeed(): void {
    this.feedError = false;
    this.loading = true;
    this.page = 0;
    this.postService.getFeed(this.page, 20, this.type).subscribe({
      next: (res) => {
        this.posts = res.content;
        this.totalPages = res.totalPages;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.feedError = true;
      }
    });
  }

  /** Appends the next page instead of replacing the list (R-19). */
  showMore(): void {
    this.loadingMore = true;
    this.postService.getFeed(this.page + 1, 20, this.type).subscribe({
      next: (res) => {
        const seen = new Set(this.posts.map(p => p.id));
        this.posts = [...this.posts, ...res.content.filter((p: FeedPostResponse) => !seen.has(p.id))];
        this.page++;
        this.totalPages = res.totalPages;
        this.loadingMore = false;
      },
      error: () => {
        this.loadingMore = false;
        this.toastService.showError('Could not load more posts.');
      }
    });
  }
}
