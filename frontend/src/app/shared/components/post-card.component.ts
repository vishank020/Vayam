import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FeedPostResponse } from '../../core/post.service';
import { timeAgo } from '../../core/time-ago';
import { plainPreview } from '../../core/plain-preview';
import { SentenceCasePipe } from '../../core/sentence-case.pipe';
import { PostActionsMenuComponent } from '../../features/post/components/post-actions-menu/post-actions-menu.component';
import { PostActionBarComponent } from './post-action-bar.component';

/**
 * One post in a list: the feed, a community, and both profile pages (W5-06, R-18).
 *
 * The title link is the card's hit area: its ::after covers the card, and the
 * links, menu and action bar sit above it, so a near-miss on a control never
 * opens the post (R-19). The meta row is one line: author, time, community.
 */
@Component({
    selector: 'app-post-card',
    imports: [CommonModule, RouterLink, SentenceCasePipe, PostActionsMenuComponent, PostActionBarComponent],
    template: `
    <article class="post-item">
      <div class="post-meta">
        @if (!post.isAnonymous && post.authorUsername) {
          <a class="avatar" [routerLink]="['/u', post.authorUsername]"
            [attr.aria-label]="'View profile of ' + post.authorUsername">
            @if (post.authorAvatarUrl) {
              <img [src]="post.authorAvatarUrl" alt="" class="avatar-img">
            }
            @if (!post.authorAvatarUrl) {
              <span class="avatar-initials">{{ ((post.authorDisplayName || post.authorUsername || '?')[0]) | uppercase }}</span>
            }
          </a>
        } @else {
          <span class="avatar" aria-hidden="true"><span class="avatar-initials avatar-anon">A</span></span>
        }

        <div class="meta-line">
          @if (!post.isAnonymous && post.authorUsername) {
            <a [routerLink]="['/u', post.authorUsername]" class="meta-author">u/{{ post.authorUsername }}</a>
          }
          @if (post.isAnonymous || !post.authorUsername) {
            <span class="meta-author">Anonymous</span>
          }
          <span class="meta-sep" aria-hidden="true">·</span>
          <time class="meta-time" [attr.datetime]="post.createdAt">{{ timeLabel }}</time>
          @if (showCommunity && post.communityId) {
            <span class="meta-sep" aria-hidden="true">·</span>
            <a [routerLink]="['/c', post.communitySlug || post.communityId]" class="meta-community">c/{{ post.communitySlug || post.communityName }}</a>
          }
        </div>

        <span class="flair" [ngClass]="'flair--' + post.postType.toLowerCase()">{{ post.postType | sentenceCase }}</span>
        @if (post.tagName) {
          <!-- The tag colour marks the border only; text in an arbitrary colour can fail contrast (H-02). -->
          <span class="post-tag" [style.border-color]="post.tagColor || 'var(--rule)'">{{ post.tagName }}</span>
        }
      </div>

      <h2 class="title-heading"><a [routerLink]="['/posts', post.id]" class="title">{{ post.title }}</a></h2>

      <!-- After the title in the DOM so it paints above the title's hit area without a
      z-index: a stacking context here would trap the phone sheet under later cards. -->
      <div class="post-actions-slot">
        <app-post-actions-menu
          [postId]="post.id"
          [authorId]="post.authorId"
          [authorUsername]="post.authorUsername"
          (deleteRequested)="deleteRequested.emit()"
          (hidden)="hidden.emit()">
        </app-post-actions-menu>
      </div>

      @if (image) {
        <img [src]="image" class="feed-media-preview" alt="" loading="lazy" />
      }

      @if (preview) {
        <p class="body-preview">{{ preview }}</p>
      }

      <app-post-action-bar [post]="post" (savedChange)="savedChange.emit($event)"></app-post-action-bar>
    </article>
    `,
    styles: [`
    :host { display: block; }
    .post-item {
      position: relative;
      padding: var(--sp-lg) var(--sp-md);
      border-bottom: 1px solid var(--rule);
      transition: background-color 0.15s;
    }
    .post-item:hover { background-color: var(--hover); }

    .post-meta { align-items: center; gap: var(--sp-sm); margin-bottom: var(--sp-sm); min-width: 0; padding-right: 40px; }
    /* Links in the meta row sit above the title's ::after; they hold nothing fixed, so their
       stacking contexts are harmless. The menu and action bar come later in the DOM instead. */
    .avatar, .meta-line a { position: relative; z-index: 1; }
    .avatar { display: inline-flex; flex-shrink: 0; }
    .avatar-img, .avatar-initials { width: 32px; height: 32px; font-size: var(--fs-sm); }
    .avatar-anon { background: var(--rule); color: var(--muted); }

    .meta-line {
      display: flex; align-items: baseline; gap: var(--sp-xs);
      /* The author line keeps at least 40% of the row; the chips give way first. */
      min-width: 40%; flex: 1 1 auto;
      font-size: var(--fs-sm); color: var(--muted);
      white-space: nowrap; overflow: hidden;
    }
    .meta-author, .meta-community { color: var(--ink); font-weight: 600; text-decoration: none; min-width: 3em; overflow: hidden; text-overflow: ellipsis; }
    /* Last in the line, so it is the part that truncates. */
    .meta-community { min-width: 0; color: var(--muted); font-weight: 500; }
    .meta-line a:hover { text-decoration: underline; }
    .meta-time { flex-shrink: 0; }
    .meta-sep { flex-shrink: 0; opacity: 0.6; }
    .flair { flex-shrink: 0; }
    .post-tag {
      min-width: 0; max-width: 30%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      font-size: var(--fs-label); font-weight: 600; color: var(--muted);
      padding: var(--sp-xs) var(--sp-sm);
      border: 1px solid var(--rule); border-radius: var(--r-round);
    }
    .post-actions-slot { position: absolute; top: calc(var(--sp-lg) - 2px); right: var(--sp-md); }

    .title-heading { margin: 0 0 var(--sp-sm); font-size: var(--fs-xl); line-height: 1.2; }
    .title {
      color: var(--ink); font-weight: 800; letter-spacing: -0.02em; text-decoration: none;
    }
    .title:hover { color: var(--signal); }
    /* The title link covers the card; controls above (z-index 1) stay clickable. */
    .title::after { content: ''; position: absolute; inset: 0; }
    .title:focus-visible { outline: none; }
    .title:focus-visible::after { outline: 2px solid var(--signal); outline-offset: -2px; }

    .feed-media-preview {
      display: block; width: 100%; max-height: 500px; object-fit: contain;
      border-radius: var(--r-soft); border: 1px solid var(--rule); background: var(--hover);
      margin-bottom: var(--sp-md);
    }
    .body-preview {
      color: var(--muted); font-size: var(--fs-base); line-height: 1.5;
      max-width: var(--measure); margin: 0 0 var(--sp-md);
      display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
    }

    @media (max-width: 767px) {
      .post-item { padding: var(--sp-md) var(--sp-sm); }
      .post-actions-slot { top: calc(var(--sp-md) - 2px); right: var(--sp-sm); }
      .title-heading { font-size: var(--fs-base); line-height: 1.4; margin-bottom: var(--sp-xs); }
      .post-meta { gap: var(--sp-xs); }
      .flair { padding: 0 var(--sp-xs); }
      .body-preview { margin-bottom: var(--sp-sm); }
      .feed-media-preview { max-height: 240px; object-fit: cover; }
    }
    /* Narrow phones: the author and time need the row more than the tag does. */
    @media (max-width: 479px) {
      .post-tag { display: none; }
    }
  `]
})
export class PostCardComponent implements OnChanges {
  @Input({ required: true }) post!: FeedPostResponse;
  /** Off inside a community, where the community is the page itself. */
  @Input() showCommunity = true;
  @Output() deleteRequested = new EventEmitter<void>();
  @Output() hidden = new EventEmitter<void>();
  @Output() savedChange = new EventEmitter<boolean>();

  preview = '';
  image: string | null = null;
  timeLabel = '';

  ngOnChanges(): void {
    this.preview = plainPreview(this.post.content);
    this.image = this.post.mediaUrls?.find(url => /\.(jpg|jpeg|png|gif|webp)(\?|$)/i.test(url)) ?? null;
    const edited = new Date(this.post.updatedAt).getTime() - new Date(this.post.createdAt).getTime() > 1000;
    this.timeLabel = (edited ? 'Edited ' : '') + timeAgo(edited ? this.post.updatedAt : this.post.createdAt);
  }
}
