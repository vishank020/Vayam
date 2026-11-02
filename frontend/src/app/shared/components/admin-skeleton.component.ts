import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-admin-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="admin-skeleton">
      <div class="skeleton skeleton-text-lg skeleton-title"></div>
      <div class="skeleton-toolbar">
        <div class="skeleton skeleton-button skeleton-button--sm"></div>
        <div class="skeleton skeleton-button skeleton-button--md"></div>
      </div>
      <div class="skeleton-table">
        <div class="skeleton-table-header">
          <div class="skeleton skeleton-text-sm skeleton-cell--sm"></div>
          <div class="skeleton skeleton-text-sm skeleton-cell--lg"></div>
          <div class="skeleton skeleton-text-sm skeleton-cell--2xl"></div>
          <div class="skeleton skeleton-text-sm skeleton-cell--xl"></div>
          <div class="skeleton skeleton-text-sm skeleton-cell--lg"></div>
          <div class="skeleton skeleton-text-sm skeleton-cell--md"></div>
        </div>
        <div class="skeleton-table-row" *ngFor="let _ of [].constructor(5); let i = index" [style.animation-delay]="(i % 5) * 0.05 + 's'">
          <div class="skeleton skeleton-text-sm skeleton-cell--xs"></div>
          <div class="skeleton skeleton-text-sm skeleton-cell--sm"></div>
          <div class="skeleton skeleton-text-sm skeleton-cell--xl"></div>
          <div class="skeleton skeleton-text-sm skeleton-cell--lg"></div>
          <div class="skeleton skeleton-text-sm skeleton-cell--sm"></div>
          <div class="skeleton skeleton-action-button"></div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .admin-skeleton {
      max-width: var(--container-wide);
      margin: 0 auto;
      padding: var(--sp-xl) var(--sp-md);
    }
    .skeleton-table {
      border: 1px solid var(--border-color);
      border-radius: var(--r-soft);
      overflow: hidden;
    }
    .skeleton-table-header {
      display: grid;
      grid-template-columns: 80px 100px 160px 140px 100px 100px;
      gap: var(--sp-sm);
      padding: var(--sp-md);
      background: var(--bg-elevated);
      border-bottom: 1px solid var(--border-color);
    }
    .skeleton-table-row {
      display: grid;
      grid-template-columns: 80px 100px 160px 140px 100px 100px;
      gap: var(--sp-sm);
      padding: var(--sp-md);
      border-bottom: 1px solid var(--border-color);
      align-items: center;
    }
    .skeleton-table-row:last-child { border-bottom: none; }
    .skeleton-title {
      width: 120px;
      margin-bottom: var(--sp-md);
    }
    .skeleton-toolbar {
      display: flex;
      gap: var(--sp-sm);
      margin-bottom: var(--sp-md);
    }
    .skeleton-button {
      height: 32px;
      border-radius: var(--r-soft);
    }
    .skeleton-button--sm { width: 60px; }
    .skeleton-button--md { width: 70px; }
    .skeleton-cell--xs { width: 50px; }
    .skeleton-cell--sm { width: 60px; }
    .skeleton-cell--md { width: 70px; }
    .skeleton-cell--lg { width: 80px; }
    .skeleton-cell--xl { width: 100px; }
    .skeleton-cell--2xl { width: 120px; }
    .skeleton-action-button {
      width: 70px;
      height: 28px;
      border-radius: var(--r-soft);
    }
  `]
})
export class AdminSkeletonComponent {}
