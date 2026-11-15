import { Component, DestroyRef, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { PostService } from '../../core/post.service';
import { AnonymousBrowsingService } from '../../core/anonymous-browsing.service';
import { SignInService } from '../../core/sign-in.service';
import { ShareService } from '../../core/share.service';
import { optimisticToggleSave, optimisticToggleVote } from '../../core/post-interaction.util';

/** What the bar reads and updates on a feed or detail post. */
export interface ActionBarPost {
  id: string;
  title: string;
  userVote?: number;
  upvoteCount?: number;
  downvoteCount?: number;
  commentCount?: number;
  isSaved?: boolean;
}

/**
 * Like, dislike, comments, save and share for one post (W5-06, R-17, R-18). Every
 * button has an accessible name with its count and toggles report `aria-pressed`.
 * Guests are asked to sign in; signed-in users get the share modal at the app root.
 */
@Component({
    selector: 'app-post-action-bar',
    imports: [CommonModule, RouterLink],
    template: `
    <div class="action-bar">
      <div class="vote-pair">
        <button type="button" class="action-pill" [class.active-like]="post.userVote === 1" (click)="vote($event, 1)"
          [attr.aria-pressed]="post.userVote === 1" [attr.aria-label]="'Like, ' + countLabel(post.upvoteCount, 'like')">
          <svg width="18" height="18" viewBox="0 0 24 24" [attr.fill]="post.userVote === 1 ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
          </svg>
          <span aria-hidden="true">{{ post.upvoteCount || 0 }}</span>
        </button>
        <button type="button" class="action-pill" [class.active-dislike]="post.userVote === -1" (click)="vote($event, -1)"
          [attr.aria-pressed]="post.userVote === -1" [attr.aria-label]="'Dislike, ' + countLabel(post.downvoteCount, 'dislike')">
          <svg width="18" height="18" viewBox="0 0 24 24" [attr.fill]="post.userVote === -1 ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"></path>
          </svg>
          <span aria-hidden="true">{{ post.downvoteCount || 0 }}</span>
        </button>
      </div>

      @if (!commentsClick.observed) {
        <a class="action-pill" [routerLink]="['/posts', post.id]" fragment="comments"
          [attr.aria-label]="countLabel(comments, 'comment')">
          <ng-container *ngTemplateOutlet="commentIcon"></ng-container>
        </a>
      }
      @if (commentsClick.observed) {
        <button type="button" class="action-pill" (click)="commentsClick.emit()"
          [attr.aria-label]="countLabel(comments, 'comment')">
          <ng-container *ngTemplateOutlet="commentIcon"></ng-container>
        </button>
      }
      <ng-template #commentIcon>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
        </svg>
        <span aria-hidden="true">{{ comments }}</span>
      </ng-template>

      <button type="button" class="action-pill" [class.active-save]="post.isSaved" (click)="save($event)"
        [attr.aria-pressed]="!!post.isSaved" aria-label="Save">
        <svg width="18" height="18" viewBox="0 0 24 24" [attr.fill]="post.isSaved ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
        </svg>
        <span class="desktop-text" aria-hidden="true">{{ post.isSaved ? 'Saved' : 'Save' }}</span>
      </button>

      <button type="button" class="action-pill" (click)="share($event)" aria-label="Share">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="18" cy="5" r="3"></circle>
          <circle cx="6" cy="12" r="3"></circle>
          <circle cx="18" cy="19" r="3"></circle>
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
        </svg>
        <span class="desktop-text" aria-hidden="true">Share</span>
      </button>
    </div>

    `,
    styles: [`
    /* Positioned without a z-index: it follows the card's title in the DOM, so it paints above
       the title's hit area without a stacking context. */
    :host { display: block; position: relative; }
    .action-bar {
      display: flex;
      align-items: center;
      gap: var(--sp-sm);
      border-top: 1px solid var(--rule);
      padding-top: var(--sp-md);
      flex-wrap: wrap;
    }
    /* The two votes sit together, apart from the other actions, so each count reads with its icon. */
    .vote-pair { display: flex; gap: var(--sp-xs); margin-right: var(--sp-md); }
    .action-pill svg { flex-shrink: 0; }
    @media (max-width: 767px) {
      .desktop-text { display: none; }
      /* One row at 320: icons sit closer to their counts and the bar never wraps. */
      .action-bar { gap: 0; flex-wrap: nowrap; padding-top: var(--sp-sm); }
      .action-pill { gap: var(--sp-xs); padding: var(--sp-xs); min-width: 40px; }
      .vote-pair { margin-right: auto; }
    }
  `]
})
export class PostActionBarComponent implements OnInit {
  @Input({ required: true }) post!: ActionBarPost;
  /** Overrides `post.commentCount`, e.g. with the loaded thread including replies. */
  @Input() commentCount: number | null = null;
  /** When bound, the comments action calls back instead of linking to the post. */
  @Output() commentsClick = new EventEmitter<void>();
  @Output() savedChange = new EventEmitter<boolean>();

  private signedIn = false;
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private authService: AuthService,
    private postService: PostService,
    private anonymousBrowsingService: AnonymousBrowsingService,
    private signIn: SignInService,
    private shareService: ShareService,
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(u => this.signedIn = u !== null);
  }

  get comments(): number {
    return this.commentCount ?? this.post.commentCount ?? 0;
  }

  countLabel(n: number | undefined | null, noun: string): string {
    const count = n || 0;
    return `${count} ${noun}${count === 1 ? '' : 's'}`;
  }

  vote(event: Event, direction: number): void {
    event.stopPropagation();
    if (!this.signedIn) {
      this.signIn.require('vote');
      return;
    }
    if (!this.anonymousBrowsingService.interceptAction()) return;
    optimisticToggleVote(event, this.post, direction, this.postService);
  }

  save(event: Event): void {
    event.stopPropagation();
    if (!this.signedIn) {
      this.signIn.require('save posts');
      return;
    }
    if (!this.anonymousBrowsingService.interceptAction()) return;
    optimisticToggleSave(event, this.post, this.postService);
    this.savedChange.emit(!!this.post.isSaved);
  }

  share(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    // Guests share or copy the link; sending it in a message needs an account (R-16).
    if (!this.signedIn) {
      this.shareService.share(this.post.title, this.shareService.postUrl(this.post.id));
      return;
    }
    this.shareService.openMessageShare(this.post.id, this.post.title);
  }
}
