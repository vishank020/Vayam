import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PostService, FeedPostResponse } from '../../../../core/post.service';
import { ToastService } from '../../../../core/toast.service';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';
import { PostCardComponent } from '../../../../shared/components/post-card.component';
import { AuthService } from '../../../../core/auth.service';

@Component({
  selector: 'app-feed-page',
  standalone: true,
  imports: [CommonModule, RouterLink, PostSkeletonComponent, PostCardComponent],
  template: `
    <div class="feed-page">
      <!-- The way into the composer from the feed (R-24); guests are asked to sign in first. -->
      <a *ngIf="authService.currentUser$ | async as user; else guestPrompt" routerLink="/posts/new" class="compose-prompt">
        <span class="compose-avatar" aria-hidden="true">{{ (user.displayName || user.username || '?').charAt(0).toUpperCase() }}</span>
        <span>Share something with your communities…</span>
      </a>
      <ng-template #guestPrompt>
        <a routerLink="/login" [queryParams]="{ redirectUrl: '/feed' }" class="compose-prompt compose-prompt--guest">Sign in to post</a>
      </ng-template>

      <app-post-skeleton *ngIf="loading" [count]="8"></app-post-skeleton>
      <div *ngIf="!loading && posts.length === 0 && !feedError" class="empty">
        No posts yet.
      </div>

      <div *ngIf="feedError" class="feed-error">
        <p>Could not load posts.</p>
        <button (click)="loadFeed()">Try again</button>
      </div>

      <div class="post-list" *ngIf="!loading && !feedError">
        <app-post-card
          *ngFor="let post of posts; trackBy: trackById"
          [post]="post"
          (deleteRequested)="onPostDeleted(post)"
          (hidden)="onPostHidden(post)">
        </app-post-card>
      </div>

      <div class="show-more" *ngIf="!loading && !feedError && page < totalPages - 1">
        <button type="button" (click)="showMore()" [disabled]="loadingMore">{{ loadingMore ? 'Loading…' : 'Show more' }}</button>
      </div>
    </div>
  `,
  styles: [`
    .feed-page { max-width: var(--container-feed); margin: 0 auto; padding: var(--sp-lg) var(--sp-md); }

    .loading, .empty { color: var(--muted); font-size: var(--fs-base); padding: var(--sp-2xl) 0; text-align: center; }
    .empty a { color: var(--ink); text-decoration: underline; font-weight: 500; }
    .feed-error { text-align: center; padding: var(--sp-2xl) var(--sp-md); color: var(--muted); }
    .feed-error button { margin-top: var(--sp-md); padding: var(--sp-sm) var(--sp-lg); border-radius: var(--r-soft); background: var(--signal); color: var(--paper); border: none; cursor: pointer; font-size: var(--fs-sm); font-weight: 600; }

    .post-list { display: flex; flex-direction: column; }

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

  constructor(
    private postService: PostService,
    private toastService: ToastService,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadFeed();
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
    this.postService.getFeed(this.page).subscribe({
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
    this.postService.getFeed(this.page + 1).subscribe({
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
