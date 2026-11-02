import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-settings-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="settings-skeleton">
      <div class="skeleton-sidebar">
        <div class="skeleton skeleton-text-lg skeleton-menu-title"></div>
        <div class="skeleton skeleton-text skeleton-menu-item"></div>
        <div class="skeleton skeleton-text skeleton-menu-item"></div>
        <div class="skeleton skeleton-text skeleton-menu-item"></div>
        <div class="skeleton skeleton-text skeleton-menu-item"></div>
        <div class="skeleton skeleton-text skeleton-menu-item--short"></div>
      </div>
      <div class="skeleton-content">
        <div class="skeleton skeleton-text-lg skeleton-section-title"></div>
        <div class="skeleton skeleton-text skeleton-section-description"></div>
        <div class="setting-row" *ngFor="let _ of [].constructor(4); let i = index" [style.animation-delay]="(i % 4) * 0.05 + 's'">
          <div class="setting-row-info">
            <div class="skeleton skeleton-text skeleton-setting-label"></div>
            <div class="skeleton skeleton-text-sm skeleton-setting-hint"></div>
          </div>
          <div class="skeleton skeleton-toggle"></div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .settings-skeleton {
      display: flex;
      gap: var(--sp-xl);
      max-width: var(--container-wide);
      margin: 0 auto;
      padding: var(--sp-xl) var(--sp-md);
    }
    .skeleton-sidebar {
      width: 180px;
      flex-shrink: 0;
    }
    .skeleton-content {
      flex: 1;
    }
    .setting-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--sp-md) 0;
      border-bottom: 1px solid var(--border-color);
    }
    .skeleton-menu-title {
      width: 80px;
      margin-bottom: var(--sp-lg);
    }
    .skeleton-menu-item {
      width: 100px;
      margin-bottom: var(--sp-md);
    }
    .skeleton-menu-item--short { width: 60px; }
    .skeleton-section-title {
      width: 140px;
      margin-bottom: var(--sp-sm);
    }
    .skeleton-section-description {
      width: 280px;
      margin-bottom: var(--sp-lg);
    }
    .setting-row-info { flex: 1; }
    .skeleton-setting-label { width: 120px; }
    .skeleton-setting-hint { width: 200px; }
    .skeleton-toggle {
      width: 48px;
      height: 24px;
      border-radius: var(--r-soft);
      flex-shrink: 0;
    }
    @media (max-width: 767px) {
      .settings-skeleton { flex-direction: column; padding: var(--sp-md); }
      .skeleton-sidebar { width: 100%; }
    }
  `]
})
export class SettingsSkeletonComponent {}
