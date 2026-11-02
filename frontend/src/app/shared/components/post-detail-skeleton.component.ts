import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-post-detail-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="post-detail-skeleton">
      <div class="skeleton skeleton-text-sm skeleton-back"></div>
      <div class="skeleton-meta">
        <div class="skeleton skeleton-round skeleton-avatar-round"></div>
        <div class="skeleton skeleton-text skeleton-author-name"></div>
        <div class="skeleton skeleton-text-sm skeleton-author-meta"></div>
      </div>
      <div class="skeleton skeleton-text-lg skeleton-title"></div>
      <div class="skeleton skeleton-text-lg skeleton-title--short"></div>
      <div class="skeleton skeleton-text skeleton-meta-line"></div>
      <div class="skeleton skeleton-media skeleton-hero"></div>
      <div class="skeleton skeleton-text skeleton-body-line"></div>
      <div class="skeleton skeleton-text skeleton-body-line"></div>
      <div class="skeleton skeleton-text skeleton-body-line--90"></div>
      <div class="skeleton skeleton-text skeleton-body-line"></div>
      <div class="skeleton skeleton-text skeleton-body-line--short"></div>
      <div class="skeleton-action-bar skeleton-detail-actions">
        <div class="skeleton skeleton-action-pill"></div>
        <div class="skeleton skeleton-action-pill"></div>
        <div class="skeleton skeleton-action-pill"></div>
        <div class="skeleton skeleton-action-pill skeleton-pill-lg"></div>
        <div class="skeleton skeleton-action-pill skeleton-pill-lg"></div>
      </div>
      <div class="skeleton-divider">
        <div class="skeleton skeleton-rule"></div>
      </div>
      <div class="comment-skeleton" *ngFor="let _ of [].constructor(3); let i = index" [style.animation-delay]="(i % 3) * 0.1 + 's'">
        <div class="skeleton-meta">
          <div class="skeleton skeleton-round skeleton-avatar-sm"></div>
          <div>
            <div class="skeleton skeleton-text-sm skeleton-comment-author"></div>
            <div class="skeleton skeleton-text skeleton-comment-time"></div>
          </div>
        </div>
        <div class="skeleton skeleton-text skeleton-comment-line"></div>
        <div class="skeleton skeleton-text skeleton-comment-line--short"></div>
        <div class="skeleton skeleton-text-sm skeleton-comment-action"></div>
      </div>
    </div>
  `,
  styles: [`
    .post-detail-skeleton {
      max-width: var(--container-feed);
      margin: 0 auto;
      padding: var(--sp-xl) var(--sp-md) var(--sp-3xl);
    }
    .skeleton-meta {
      display: flex;
      align-items: center;
      gap: var(--sp-md);
      margin-bottom: var(--sp-md);
    }
    .comment-skeleton {
      padding: var(--sp-md) 0;
      border-bottom: 1px solid var(--border-color);
    }
    .comment-skeleton:last-child { border-bottom: none; }
    .skeleton-back {
      width: 120px;
      margin-bottom: var(--sp-xl);
    }
    .skeleton-avatar-round {
      width: 40px;
      height: 40px;
    }
    .skeleton-avatar-sm {
      width: 32px;
      height: 32px;
    }
    .skeleton-author-name { width: 200px; }
    .skeleton-author-meta { width: 80px; }
    .skeleton-title { width: 90%; }
    .skeleton-title--short {
      width: 60%;
      margin-bottom: var(--sp-lg);
    }
    .skeleton-meta-line {
      width: 50px;
      margin-bottom: var(--sp-xl);
    }
    .skeleton-hero {
      height: 300px;
      margin-bottom: var(--sp-xl);
    }
    .skeleton-body-line { width: 100%; }
    .skeleton-body-line--90 { width: 90%; }
    .skeleton-body-line--short {
      width: 65%;
      margin-bottom: var(--sp-xl);
    }
    .skeleton-detail-actions {
      border-top: 1px solid var(--border-color);
      padding-top: var(--sp-lg);
    }
    .skeleton-pill-lg { width: 80px; }
    .skeleton-divider {
      margin: var(--sp-3xl) 0 var(--sp-xl);
    }
    .skeleton-rule {
      width: 40px;
      height: 4px;
      border-radius: var(--r-flat);
    }
    .skeleton-comment-author { width: 100px; }
    .skeleton-comment-time {
      width: 180px;
      height: 0.7rem;
    }
    .skeleton-comment-line { width: 95%; }
    .skeleton-comment-line--short { width: 70%; }
    .skeleton-comment-action {
      width: 60px;
      height: 0.7rem;
    }
    @media (max-width: 767px) {
      .post-detail-skeleton { padding: var(--sp-lg) var(--sp-md) var(--sp-2xl); }
    }
  `]
})
export class PostDetailSkeletonComponent {}
