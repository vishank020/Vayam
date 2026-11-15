import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { DmService } from '../core/dm.service';
import { Subscription } from 'rxjs';
import { APP_VERSION } from '../core/version';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <aside class="sidebar">
      <nav class="sidebar-nav" aria-label="Main">
        <a routerLink="/feed" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-item" (click)="onFeedClick($event)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
          <span class="nav-label">Feed</span>
        </a>
        <a routerLink="/communities" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
          <span class="nav-label">Communities</span>
        </a>
        <a routerLink="/questions" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
          <span class="nav-label">Q&amp;A</span>
        </a>
        <!-- Messages, profile and settings only for signed-in users: for guests they lead to the sign-in page (R-04). -->
        <ng-container *ngIf="authService.currentUser$ | async">
          <a routerLink="/dm" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-item"
             [attr.aria-label]="unreadDmCount > 0 ? 'Messages, ' + unreadDmCount + ' unread' : null">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
            <span class="nav-label">Messages</span>
            <span class="dm-badge" *ngIf="unreadDmCount > 0" aria-hidden="true">{{ unreadDmCount }}</span>
          </a>
          <a routerLink="/profile" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-item">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
            <span class="nav-label">You</span>
          </a>

          <div class="nav-divider"></div>

          <a routerLink="/settings" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-item nav-item--desktop">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
            <span class="nav-label">Settings</span>
          </a>
        </ng-container>

        <div class="nav-spacer"></div>

        <div class="legal-section">
          <a routerLink="/privacy-policy" class="legal-link">Privacy policy</a>
          <a routerLink="/terms-and-conditions" class="legal-link">Terms and conditions</a>
          <span class="version">{{ version }}</span>
        </div>
      </nav>
    </aside>
  `,
  styles: [`
    .sidebar {
      width: var(--sidebar-width);
      height: var(--shell-height);
      position: fixed;
      left: 0;
      top: var(--header-height);
      background-color: var(--paper);
      border-right: 1px solid var(--rule);
      overflow-y: auto;
      z-index: 900;
    }

    .sidebar-nav {
      display: flex;
      flex-direction: column;
      padding: var(--sp-md) 0;
      min-height: calc(100% - 2rem);
    }

    .nav-item {
      display: flex;
      align-items: center;
      padding: var(--sp-md) var(--sp-lg);
      color: var(--ink);
      text-decoration: none;
      font-size: var(--fs-base);
      font-weight: 500;
      border-left: 4px solid transparent;
      transition: background-color 0.1s ease, border-color 0.1s ease, color 0.1s ease;
      gap: var(--sp-md);
    }

    .nav-item:hover {
      background-color: var(--surface);
    }

    .nav-item.active {
      color: var(--signal);
      border-left-color: var(--signal);
      background-color: var(--surface);
    }

    .nav-item svg {
      opacity: 0.8;
    }

    .nav-item.active svg {
      opacity: 1;
      stroke: var(--signal);
    }

    .dm-badge {
      background: var(--signal);
      color: var(--on-signal);
      font-size: var(--fs-xs);
      font-weight: 700;
      padding: var(--sp-xs) var(--sp-sm);
      border-radius: var(--r-round);
      margin-left: auto;
      line-height: 1.1;
    }

    .nav-divider {
      height: 1px;
      background-color: var(--rule);
      margin: var(--sp-md) var(--sp-lg);
    }

    .nav-spacer {
      flex: 1;
    }

    .legal-section {
      padding: var(--sp-md) var(--sp-lg);
      border-top: 1px solid var(--rule);
      display: flex;
      flex-direction: column;
      gap: var(--sp-sm);
    }

    .legal-link {
      font-size: var(--fs-sm);
      color: var(--muted);
      text-decoration: none;
    }

    .legal-link:hover {
      color: var(--signal);
      text-decoration: underline;
    }

    .version {
      font-size: var(--fs-xs);
      color: var(--muted);
      margin-top: var(--sp-xs);
    }

    /* Tablet (768–1023): a rail of icon-over-label items; settings and the legal links
       stay in the account menu and on wider screens (A-19, R-07). */
    @media (max-width: 1023px) {
      .sidebar { width: var(--rail-width); }
      .sidebar-nav { padding: var(--sp-sm) 0; }
      .nav-item {
        flex-direction: column;
        gap: var(--sp-xs);
        padding: var(--sp-sm) var(--sp-xs);
        border-left-width: 3px;
        font-size: var(--fs-label);
        font-weight: 600;
        text-align: center;
        position: relative;
      }
      .nav-label { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dm-badge { position: absolute; top: var(--sp-xs); right: var(--sp-sm); margin: 0; }
      .nav-item--desktop, .nav-divider, .nav-spacer, .legal-section { display: none; }
    }
    /* Phones: the tab bar is the navigation. */
    @media (max-width: 767px) {
      .sidebar { display: none; }
    }
  `]
})
export class AppSidebarComponent implements OnInit, OnDestroy {
  readonly version = APP_VERSION;
  unreadDmCount = 0;
  private sub = new Subscription();

  constructor(
    public authService: AuthService,
    private router: Router,
    private dmService: DmService
  ) {}

  ngOnInit() {
    this.sub.add(
      this.dmService.unreadCount$.subscribe(c => this.unreadDmCount = c)
    );
    this.sub.add(
      this.authService.currentUser$.subscribe(user => {
        if (user) {
          this.dmService.fetchUnreadCount();
        } else {
          this.dmService.setUnreadCount(0);
        }
      })
    );
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  onFeedClick(event: Event) {
    if (this.router.url === '/feed' || this.router.url === '/') {
      event.preventDefault();
      this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
        this.router.navigate(['/feed']);
      });
    }
  }
}
