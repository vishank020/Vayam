import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SidebarService } from '../../core/sidebar.service';
import { DmService } from '../../core/dm.service';
import { NotificationService } from '../../core/notification.service';
import { AuthService } from '../../core/auth.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <nav class="bottom-nav">
      <a routerLink="/feed" routerLinkActive="active" class="nav-tab" aria-label="Feed">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
          <polyline points="9 22 9 12 15 12 15 22"></polyline>
        </svg>
        <span class="tab-label">Feed</span>
      </a>
      <a routerLink="/communities" routerLinkActive="active" class="nav-tab" aria-label="Communities">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
          <circle cx="9" cy="7" r="4"></circle>
          <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
          <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
        </svg>
        <span class="tab-label">Communities</span>
      </a>
      <a routerLink="/questions" routerLinkActive="active" class="nav-tab" aria-label="Q&A">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
          <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>
        <span class="tab-label">Q&A</span>
      </a>
      <a routerLink="/search" routerLinkActive="active" class="nav-tab" aria-label="Search">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <span class="tab-label">Search</span>
      </a>
      <button class="nav-tab nav-tab--menu" (click)="openSidebar()" aria-label="Menu">
        <div class="nav-menu-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
          <span class="menu-badge" *ngIf="unreadDmCount > 0 || unreadNotificationCount > 0"></span>
        </div>
        <span class="tab-label">Menu</span>
      </button>
    </nav>
  `,
  styles: [`
    .bottom-nav {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      /* 56px of tabs plus the home indicator, not 56px squeezed by it */
      height: calc(56px + var(--safe-bottom));
      padding-bottom: var(--safe-bottom);
      background: var(--paper);
      border-top: 1px solid var(--rule);
      z-index: 1001;
      display: flex;
      justify-content: space-around;
      align-items: center;
      box-sizing: content-box;
    }
    .nav-tab {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      min-width: 44px;
      min-height: 44px;
      color: var(--muted);
      text-decoration: none;
      background: transparent;
      border: none;
      cursor: pointer;
      padding: 0;
      font-family: inherit;
      transition: color 0.15s;
    }
    .nav-menu-icon {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .nav-tab.active {
      color: var(--signal);
    }
    .nav-tab:hover {
      color: var(--ink);
    }
    .nav-tab svg {
      display: block;
    }
    .menu-badge {
      position: absolute;
      top: -2px;
      right: -2px;
      width: 8px;
      height: 8px;
      background-color: var(--signal);
      border-radius: var(--r-round);
      border: 1px solid var(--paper);
    }
    .tab-label {
      font-size: var(--fs-label);
      font-weight: 600;
      line-height: 1;
    }
    @media (min-width: 1024px) {
      .bottom-nav {
        display: none;
      }
    }
    @media (max-width: 479px) {
      .tab-label {
        display: none;
      }
      .nav-tab {
        min-width: 48px;
      }
    }
  `]
})
export class BottomNavComponent implements OnInit, OnDestroy {
  unreadDmCount = 0;
  unreadNotificationCount = 0;
  private sub = new Subscription();

  constructor(
    private sidebarService: SidebarService,
    private dmService: DmService,
    private notificationService: NotificationService,
    public authService: AuthService
  ) {}

  ngOnInit() {
    this.sub.add(
      this.dmService.unreadCount$.subscribe(c => this.unreadDmCount = c)
    );
    this.sub.add(
      this.notificationService.unreadCount$.subscribe(c => this.unreadNotificationCount = c)
    );
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  openSidebar(): void {
    this.sidebarService.toggle();
  }
}
