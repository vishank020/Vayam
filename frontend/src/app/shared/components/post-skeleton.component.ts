import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-post-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="post-skeleton-item" *ngFor="let _ of [].constructor(count); let i = index" [style.animation-delay]="(i % 6) * 0.08 + 's'">
      <div class="skeleton-meta">
        <div class="skeleton skeleton-round skeleton-avatar-round"></div>
        <div class="skeleton-meta-body">
          <div class="meta-skeleton-row">
            <div class="skeleton skeleton-text-sm skeleton-meta-name"></div>
            <div class="skeleton skeleton-bullet"></div>
            <div class="skeleton skeleton-text-sm skeleton-meta-time"></div>
            <div class="skeleton skeleton-bullet"></div>
            <div class="skeleton skeleton-text-sm skeleton-meta-flair"></div>
            <div class="skeleton skeleton-flair"></div>
          </div>
        </div>
        <div class="skeleton skeleton-action-pill skeleton-more"></div>
      </div>
      <div class="skeleton skeleton-text-lg skeleton-post-title"></div>
      <div class="skeleton skeleton-media skeleton-media--block" *ngIf="showMedia"></div>
      <div class="skeleton skeleton-text skeleton-post-line"></div>
      <div class="skeleton skeleton-text skeleton-post-line--92"></div>
      <div class="skeleton skeleton-text skeleton-post-line--short"></div>
      <div class="skeleton-action-bar">
        <div class="skeleton skeleton-action-pill"></div>
        <div class="skeleton skeleton-action-pill"></div>
        <div class="skeleton skeleton-action-pill"></div>
        <div class="skeleton skeleton-action-pill skeleton-pill-lg"></div>
        <div class="skeleton skeleton-action-pill skeleton-pill-lg"></div>
      </div>
    </div>
  `,
  styles: [`
    .post-skeleton-item {
      padding: var(--sp-xl) 0;
      border-bottom: 1px solid var(--border-color);
    }
    .post-skeleton-item:first-child { padding-top: 0; }
    .skeleton-meta {
      display: flex;
      align-items: flex-start;
      gap: var(--sp-md);
      margin-bottom: var(--sp-md);
    }
    .meta-skeleton-row {
      display: flex;
      align-items: center;
      gap: var(--sp-sm);
      flex-wrap: wrap;
    }
    .skeleton-avatar-round {
      width: 40px;
      height: 40px;
    }
    .skeleton-meta-body {
      flex: 1;
      min-width: 0;
    }
    .skeleton-meta-name {
      width: 60px;
      margin-bottom: 0;
      flex-shrink: 0;
    }
    .skeleton-meta-time {
      width: 48px;
      margin-bottom: 0;
      flex-shrink: 0;
    }
    .skeleton-meta-flair {
      width: 52px;
      margin-bottom: 0;
      flex-shrink: 0;
    }
    .skeleton-more {
      width: 28px;
      height: 28px;
      margin-top: var(--sp-xs);
    }
    .skeleton-post-title {
      width: 85%;
      margin-bottom: var(--sp-md);
    }
    .skeleton-media--block { display: block; }
    .skeleton-post-line { width: 100%; }
    .skeleton-post-line--92 { width: 92%; }
    .skeleton-post-line--short { width: 55%; }
    .skeleton-pill-lg { width: 80px; }
    @media (max-width: 767px) {
      .post-skeleton-item { padding: var(--sp-lg) 0; }
    }
  `]
})
export class PostSkeletonComponent {
  @Input() count = 6;
  @Input() showMedia = false;
}
