import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-profile-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="profile-skeleton">
      <div class="skeleton-card">
        <div class="skeleton skeleton-banner"></div>
        <div class="skeleton-header-top">
          <div class="skeleton skeleton-avatar-lg"></div>
          <div class="skeleton-header-actions">
            <div class="skeleton skeleton-action-pill"></div>
            <div class="skeleton skeleton-action-pill"></div>
            <div class="skeleton skeleton-action-pill"></div>
          </div>
        </div>
        <div class="skeleton-info">
          <div class="skeleton skeleton-text-lg skeleton-name"></div>
          <div class="skeleton skeleton-text-sm skeleton-handle"></div>
          <div class="skeleton skeleton-text skeleton-bio"></div>
          <div class="skeleton skeleton-text skeleton-bio-short"></div>
          <div class="skeleton-stats">
            <div class="skeleton skeleton-text skeleton-stat"></div>
            <div class="skeleton skeleton-text skeleton-stat"></div>
            <div class="skeleton skeleton-text skeleton-stat"></div>
            <div class="skeleton skeleton-text skeleton-stat"></div>
          </div>
        </div>
      </div>
      <div class="skeleton-tabs">
        <div class="skeleton skeleton-text skeleton-tab skeleton-tab--sm"></div>
        <div class="skeleton skeleton-text skeleton-tab skeleton-tab--md"></div>
        <div class="skeleton skeleton-text skeleton-tab skeleton-tab--wide"></div>
      </div>
      <div class="post-skeleton-item">
        <div class="skeleton-meta">
          <div class="skeleton skeleton-round skeleton-avatar-sm"></div>
          <div class="skeleton-meta-body">
            <div class="skeleton skeleton-text-sm skeleton-meta-name"></div>
            <div class="skeleton skeleton-text skeleton-meta-time"></div>
          </div>
        </div>
        <div class="skeleton skeleton-text-lg skeleton-post-title"></div>
        <div class="skeleton skeleton-text skeleton-post-line"></div>
        <div class="skeleton skeleton-text skeleton-post-line--short"></div>
        <div class="skeleton-action-bar">
          <div class="skeleton skeleton-action-pill"></div>
          <div class="skeleton skeleton-action-pill"></div>
          <div class="skeleton skeleton-action-pill"></div>
          <div class="skeleton skeleton-action-pill skeleton-action-pill--wide"></div>
          <div class="skeleton skeleton-action-pill skeleton-action-pill--wide"></div>
        </div>
      </div>
      <div class="post-skeleton-item">
        <div class="skeleton-meta">
          <div class="skeleton skeleton-round skeleton-avatar-sm"></div>
          <div class="skeleton-meta-body">
            <div class="skeleton skeleton-text-sm skeleton-meta-name"></div>
            <div class="skeleton skeleton-text skeleton-meta-time"></div>
          </div>
        </div>
        <div class="skeleton skeleton-text-lg skeleton-post-title"></div>
        <div class="skeleton skeleton-text skeleton-post-line"></div>
        <div class="skeleton skeleton-text skeleton-post-line--short"></div>
        <div class="skeleton-action-bar">
          <div class="skeleton skeleton-action-pill"></div>
          <div class="skeleton skeleton-action-pill"></div>
          <div class="skeleton skeleton-action-pill"></div>
          <div class="skeleton skeleton-action-pill skeleton-action-pill--wide"></div>
          <div class="skeleton skeleton-action-pill skeleton-action-pill--wide"></div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .profile-skeleton {
      max-width: var(--container-wide);
      margin: 0 auto;
      padding: var(--sp-xl) var(--sp-md);
    }
    .skeleton-card {
      background: var(--bg-elevated);
      border: 1px solid var(--border-color);
      border-radius: var(--r-soft);
      margin-bottom: var(--sp-xl);
      overflow: hidden;
    }
    .skeleton-header-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding: 0 var(--sp-xl);
      margin-top: -70px;
      margin-bottom: var(--sp-lg);
    }
    .skeleton-info {
      padding: 0 var(--sp-xl) var(--sp-xl);
    }
    .skeleton-stats {
      display: flex;
      gap: var(--sp-lg);
      margin-top: var(--sp-lg);
    }
    .skeleton-tabs {
      display: flex;
      gap: var(--sp-xl);
      border-bottom: 1px solid var(--border-color);
      margin-bottom: var(--sp-lg);
      padding-bottom: var(--sp-md);
    }
    .post-skeleton-item {
      padding: var(--sp-lg);
      border: 1px solid var(--border-color);
      border-radius: var(--r-soft);
      margin-bottom: var(--sp-md);
      background: var(--bg-elevated);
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
      border-top: 1px solid var(--border-color);
      padding-top: var(--sp-md);
      margin-top: var(--sp-md);
    }
    .skeleton-header-actions {
      display: flex;
      gap: var(--sp-sm);
      align-self: flex-start;
    }
    .skeleton-name { width: 200px; }
    .skeleton-handle { width: 100px; }
    .skeleton-bio {
      width: 300px;
      margin-top: var(--sp-md);
    }
    .skeleton-bio-short { width: 250px; }
    .skeleton-stat { width: 80px; }
    .skeleton-tab { height: 1rem; }
    .skeleton-tab--sm { width: 60px; }
    .skeleton-tab--md { width: 80px; }
    .skeleton-tab--wide { width: 70px; }
    .skeleton-avatar-sm {
      width: 36px;
      height: 36px;
    }
    .skeleton-meta-body { flex: 1; }
    .skeleton-meta-name { width: 30%; }
    .skeleton-meta-time {
      width: 20%;
      height: 0.7rem;
    }
    .skeleton-post-title {
      width: 60%;
      margin-bottom: var(--sp-sm);
    }
    .skeleton-post-line { width: 90%; }
    .skeleton-post-line--short { width: 70%; }
    .skeleton-action-pill--wide { width: 80px; }
    @media (max-width: 767px) {
      .profile-skeleton { padding: var(--sp-md); }
      .skeleton-header-top { flex-direction: column; align-items: center; padding: 0 var(--sp-md); margin-top: -50px; }
      .skeleton-info { padding: 0 var(--sp-md) var(--sp-lg); }
      .skeleton-stats { justify-content: center; }
      .skeleton-tabs { gap: var(--sp-md); overflow-x: auto; }
    }
  `]
})
export class ProfileSkeletonComponent {}
