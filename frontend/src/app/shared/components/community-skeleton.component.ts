import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-community-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="community-skeleton">
      <div class="skeleton skeleton-text-sm skeleton-breadcrumb"></div>
      <div class="skeleton skeleton-banner"></div>
      <div class="community-header">
        <div class="community-identity">
          <div class="skeleton skeleton-avatar-md"></div>
          <div>
            <div class="skeleton skeleton-text-lg skeleton-community-name"></div>
            <div class="skeleton skeleton-text-sm skeleton-community-handle"></div>
            <div class="skeleton skeleton-text-sm skeleton-community-meta"></div>
          </div>
        </div>
        <div class="community-actions">
          <div class="skeleton skeleton-action-pill skeleton-pill-sm"></div>
          <div class="skeleton skeleton-action-pill skeleton-pill-2xl"></div>
        </div>
      </div>
      <div class="skeleton skeleton-text skeleton-community-bio"></div>
      <div class="skeleton skeleton-text-sm skeleton-community-bio--short"></div>
      <div class="skeleton-tabs">
        <div class="skeleton skeleton-text skeleton-tab skeleton-tab--xs"></div>
        <div class="skeleton skeleton-text skeleton-tab skeleton-tab--sm"></div>
        <div class="skeleton skeleton-text skeleton-tab skeleton-tab--md"></div>
      </div>
      <div class="post-type-filters">
        <div class="skeleton skeleton-action-pill skeleton-pill-xs"></div>
        <div class="skeleton skeleton-action-pill skeleton-pill-md"></div>
        <div class="skeleton skeleton-action-pill skeleton-pill-xl"></div>
        <div class="skeleton skeleton-action-pill skeleton-pill-sm"></div>
        <div class="skeleton skeleton-action-pill skeleton-pill-xs"></div>
      </div>
      <div class="post-skeleton-item" *ngFor="let _ of [].constructor(3); let i = index" [style.animation-delay]="(i % 3) * 0.08 + 's'">
        <div class="skeleton-meta">
          <div class="skeleton skeleton-round skeleton-avatar-round"></div>
          <div class="skeleton-meta-body">
            <div class="skeleton skeleton-text-sm skeleton-meta-name"></div>
            <div class="skeleton skeleton-text skeleton-meta-time"></div>
          </div>
          <div class="skeleton skeleton-action-pill"></div>
        </div>
        <div class="skeleton skeleton-text-lg skeleton-post-title"></div>
        <div class="skeleton skeleton-text skeleton-post-line"></div>
        <div class="skeleton skeleton-text skeleton-post-line--short"></div>
        <div class="skeleton skeleton-action-bar">
          <div class="skeleton skeleton-action-pill"></div>
          <div class="skeleton skeleton-action-pill"></div>
          <div class="skeleton skeleton-action-pill"></div>
          <div class="skeleton skeleton-action-pill skeleton-pill-lg"></div>
          <div class="skeleton skeleton-action-pill skeleton-pill-lg"></div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .community-skeleton {
      max-width: var(--container-max-width);
      margin: var(--sp-xl) auto;
      padding: 0 var(--sp-md);
    }
    .community-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: var(--sp-sm);
      gap: var(--sp-md);
      flex-wrap: wrap;
    }
    .skeleton-tabs {
      display: flex;
      gap: 0;
      border-bottom: 1px solid var(--border-color);
      margin: var(--sp-md) 0;
      padding-bottom: var(--sp-sm);
      gap: var(--sp-xl);
    }
    .post-type-filters {
      display: flex;
      gap: var(--sp-sm);
      margin-bottom: var(--sp-lg);
      flex-wrap: wrap;
    }
    .post-skeleton-item {
      padding: var(--sp-xl) 0;
      border-bottom: 1px solid var(--border-color);
    }
    .skeleton-meta {
      display: flex;
      align-items: flex-start;
      gap: var(--sp-md);
      margin-bottom: var(--sp-md);
    }
    .skeleton-action-bar {
      display: flex;
      align-items: center;
      gap: var(--sp-sm);
      margin-top: var(--sp-md);
    }
    .skeleton-breadcrumb {
      width: 160px;
      margin-bottom: var(--sp-md);
    }
    .community-identity {
      display: flex;
      align-items: center;
      gap: var(--sp-md);
    }
    .community-actions {
      display: flex;
      gap: var(--sp-sm);
    }
    .skeleton-community-name { width: 180px; }
    .skeleton-community-handle { width: 120px; }
    .skeleton-community-meta {
      width: 100px;
      margin-top: var(--sp-xs);
    }
    .skeleton-community-bio {
      width: 70%;
      margin-top: var(--sp-sm);
    }
    .skeleton-community-bio--short { width: 40%; }
    .skeleton-tab { height: 1rem; }
    .skeleton-tab--xs { width: 50px; }
    .skeleton-tab--sm { width: 60px; }
    .skeleton-tab--md { width: 70px; }
    .skeleton-pill-xs { width: 50px; }
    .skeleton-pill-sm { width: 60px; }
    .skeleton-pill-md { width: 70px; }
    .skeleton-pill-lg { width: 80px; }
    .skeleton-pill-xl { width: 90px; }
    .skeleton-pill-2xl { width: 110px; }
    .skeleton-avatar-round {
      width: 40px;
      height: 40px;
    }
    .skeleton-meta-body { flex: 1; }
    .skeleton-meta-name { width: 40%; }
    .skeleton-meta-time {
      width: 25%;
      height: 0.7rem;
    }
    .skeleton-post-title {
      width: 60%;
      margin-bottom: var(--sp-md);
    }
    .skeleton-post-line { width: 90%; }
    .skeleton-post-line--short { width: 70%; }
    @media (max-width: 767px) {
      .community-skeleton { margin: var(--sp-md) auto; }
      .community-header { flex-direction: column; }
      .post-skeleton-item { padding: var(--sp-lg) 0; }
    }
  `]
})
export class CommunitySkeletonComponent {}
