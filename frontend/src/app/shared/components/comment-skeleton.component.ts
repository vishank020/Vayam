import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-comment-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="comment-skeleton-item" *ngFor="let _ of [].constructor(count); let i = index" [style.animation-delay]="(i % 4) * 0.08 + 's'">
      <div class="skeleton-row">
        <div class="skeleton skeleton-round skeleton-avatar"></div>
        <div class="skeleton-body">
          <div class="skeleton skeleton-text-sm skeleton-author"></div>
          <div class="skeleton skeleton-text skeleton-time"></div>
          <div class="skeleton skeleton-text skeleton-line"></div>
          <div class="skeleton skeleton-text skeleton-line--short"></div>
          <div class="skeleton skeleton-text-sm skeleton-action"></div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .comment-skeleton-item {
      padding: var(--sp-md) 0;
      border-bottom: 1px solid var(--border-color);
    }
    .comment-skeleton-item:last-child {
      border-bottom: none;
    }
    .skeleton-row {
      display: flex;
      gap: var(--sp-sm);
    }
    .skeleton-avatar {
      width: 32px;
      height: 32px;
      flex-shrink: 0;
    }
    .skeleton-body {
      flex: 1;
      min-width: 0;
    }
    .skeleton-author {
      width: 120px;
      margin-bottom: var(--sp-xs);
    }
    .skeleton-time {
      width: 180px;
      height: 0.7rem;
      margin-bottom: var(--sp-sm);
    }
    .skeleton-line { width: 95%; }
    .skeleton-line--short { width: 80%; }
    .skeleton-action {
      width: 60px;
      height: 0.7rem;
      margin-top: var(--sp-xs);
    }
  `]
})
export class CommentSkeletonComponent {
  @Input() count = 4;
}
