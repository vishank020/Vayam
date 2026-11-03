import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { DmService } from '../../core/dm.service';
import { AuthService } from '../../core/auth.service';
import { Subscription } from 'rxjs';

/**
 * The phone tab bar (A-19, W5-07): below 768px it is the only navigation. Labels are
 * always on; Messages carries the unread count. Guests get Sign in instead of
 * Messages and You, which would only lead to the sign-in page.
 */
@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <nav class="bottom-nav" aria-label="Main">
      <a routerLink="/feed" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-tab">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
          <polyline points="9 22 9 12 15 12 15 22"></polyline>
        </svg>
        <span class="tab-label">Feed</span>
      </a>
      <a routerLink="/communities" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-tab">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
          <circle cx="9" cy="7" r="4"></circle>
          <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
          <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
        </svg>
        <span class="tab-label">Communities</span>
      </a>
      <a routerLink="/questions" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-tab">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10"></circle>
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
          <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>
        <span class="tab-label">Q&amp;A</span>
      </a>

      <ng-container *ngIf="authService.currentUser$ | async; else guestTab">
        <a routerLink="/dm" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-tab"
           [attr.aria-label]="unreadDmCount > 0 ? 'Messages, ' + unreadDmCount + ' unread' : null">
          <span class="tab-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
            <span class="tab-badge" *ngIf="unreadDmCount > 0" aria-hidden="true">{{ unreadDmCount > 99 ? '99+' : unreadDmCount }}</span>
          </span>
          <span class="tab-label">Messages</span>
        </a>
        <a routerLink="/profile" routerLinkActive="active" ariaCurrentWhenActive="page" class="nav-tab">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
          <span class="tab-label">You</span>
        </a>
      </ng-container>
      <ng-template #guestTab>
        <a routerLink="/login" [queryParams]="{ redirectUrl: router.url }" routerLinkActive="active" class="nav-tab">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
            <polyline points="10 17 15 12 10 7"></polyline>
            <line x1="15" y1="12" x2="3" y2="12"></line>
          </svg>
          <span class="tab-label">Sign in</span>
        </a>
      </ng-template>
    </nav>
  `,
  styles: [`
    .bottom-nav {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      /* 56px of tabs plus the home indicator, not 56px squeezed by it */
      height: calc(var(--tabbar-height) + var(--safe-bottom));
      padding-bottom: var(--safe-bottom);
      background: var(--paper);
      border-top: 1px solid var(--rule);
      z-index: 1001;
      display: flex;
      align-items: stretch;
      box-sizing: content-box;
    }
    .nav-tab {
      /* Sized by label, so "Communities" fits whole at 320 next to the short tabs. */
      flex: 1 1 auto;
      min-width: 44px;
      padding: 0 2px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      color: var(--muted);
      text-decoration: none;
      transition: color 0.15s;
    }
    .nav-tab.active { color: var(--signal); }
    .nav-tab:hover { color: var(--ink); }
    .nav-tab svg { display: block; }
    .tab-icon { position: relative; display: flex; }
    .tab-badge {
      position: absolute;
      top: -6px;
      left: 14px;
      min-width: 18px;
      height: 18px;
      padding: 0 var(--sp-xs);
      box-sizing: border-box;
      border-radius: var(--r-round);
      border: 2px solid var(--paper);
      background: var(--signal);
      color: var(--on-signal);
      font-size: var(--fs-xs);
      font-weight: 700;
      line-height: 14px;
      text-align: center;
    }
    .tab-label {
      max-width: 100%;
      font-size: var(--fs-label);
      font-weight: 600;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    /* Phones only: the rail (768–1023) and the sidebar (≥1024) take over above. */
    @media (min-width: 768px) {
      .bottom-nav { display: none; }
    }
  `]
})
export class BottomNavComponent implements OnInit, OnDestroy {
  unreadDmCount = 0;
  private sub = new Subscription();

  constructor(
    private dmService: DmService,
    public authService: AuthService,
    public router: Router
  ) {}

  ngOnInit() {
    this.sub.add(
      this.dmService.unreadCount$.subscribe(c => this.unreadDmCount = c)
    );
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }
}
