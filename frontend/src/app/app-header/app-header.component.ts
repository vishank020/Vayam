import { Component, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../core/auth.service';
import { UserResponse } from '../core/user.service';
import { AnonymousBrowsingService } from '../core/anonymous-browsing.service';
import { NotificationBellComponent } from '../features/notification/notification-bell/notification-bell.component';
import { ShellService } from '../core/shell.service';

@Component({
    selector: 'app-header',
    imports: [CommonModule, RouterLink, FormsModule, NotificationBellComponent],
    template: `
    @if (isAnonymousMode) {
      <div class="anon-banner">
        <div class="anon-banner-content">
          <span>👤 Anonymous browsing is on</span>
          <button class="btn-disable-anon" (click)="toggleAnonymousMode()">Disable</button>
        </div>
      </div>
    }
    <header class="navbar" [class.has-banner]="isAnonymousMode">
      <div class="navbar-left">
        <!-- Members go to their feed; the landing page at / is for guests (Q-L01). -->
        <a [routerLink]="(authService.currentUser$ | async) ? '/feed' : '/'" class="logo" aria-label="Vayam home">
          <!-- Mark: a broad-nib V (Sanskrit "we") — thick and thin strokes meeting, one signal dot. Source: public/favicon.svg -->
          <svg class="logo-mark" viewBox="10 10 46 44" aria-hidden="true">
            <path fill="currentColor" d="M10.8 14.2 L24.6 12.4 C27.6 21.8 30.4 30.8 33.2 39.4 L44.2 15.2 C45.8 12.4 50.4 11.2 54.2 12.2 C48.2 25 41.4 38.2 35.4 50.8 C34.4 52.8 31.8 52.8 30.8 50.6 C24.6 38.4 18 26.2 10.8 14.2 Z"/>
            <circle cx="34.6" cy="19.6" r="4.4" class="logo-dot"/>
          </svg>
          <span>Vayam</span>
        </a>
      </div>

      <!-- Sign-in pages get the logo only: the form is the task, the logo the way out (R-08). -->
      <!-- The landing page: Sign in only. Its hero holds the one solid button, Join Vayam (L-04, W5-16). -->
      @if (shell.current.chrome === 'landing') {
        <div class="navbar-right">
          <a routerLink="/login" class="nav-link">Sign in</a>
        </div>
      }

      @if (shell.current.chrome !== 'auth' && shell.current.chrome !== 'landing') {
        <div class="navbar-center">
          <div class="search-bar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              placeholder="Search posts, communities, users..."
              [(ngModel)]="searchQuery"
              (keyup.enter)="onSearch()"
              />
            </div>
          </div>
          <div class="navbar-right">
            <!-- Below 1024 search is a task one tap away, not a squeezed field (R-08). -->
            <a routerLink="/search" class="icon-link search-link" aria-label="Search">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </a>
            @if (authService.currentUser$ | async; as user) {
              <button class="btn-create-post" (click)="onCreatePostClick()" aria-label="Create post">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                <span>Create post</span>
              </button>
              <app-notification-bell></app-notification-bell>
              <div class="avatar-container" (keydown.escape)="dropdownOpen = false">
                <button
                  type="button"
                  class="avatar-trigger"
                  (click)="toggleDropdown($event)"
                  [attr.aria-label]="accountMenuLabel(user)"
                  aria-haspopup="menu"
                  [attr.aria-expanded]="dropdownOpen"
                  >
                  @if (isAnonymousMode) {
                    <span class="avatar-circle anon-avatar" aria-hidden="true">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                    </span>
                  } @else {
                    @if (user.avatarUrl) {
                      <img [src]="user.avatarUrl" class="avatar-img" alt="" />
                    }
                    @if (!user.avatarUrl) {
                      <span class="avatar-circle">
                        {{ getInitials(user.displayName || user.username) }}
                      </span>
                    }
                  }
                </button>
                @if (dropdownOpen) {
                  <div class="dropdown-menu" role="menu">
                    <a routerLink="/profile" class="dropdown-item" role="menuitem">Profile</a>
                    <a routerLink="/settings" class="dropdown-item" role="menuitem">Settings</a>
                    <a routerLink="/drafts" class="dropdown-item" role="menuitem">Drafts</a>
                    <button type="button" class="dropdown-item" role="menuitem" (click)="toggleAnonymousMode()">
                      {{ isAnonymousMode ? 'Turn off anonymous' : 'Turn on anonymous' }}
                    </button>
                    <div class="dropdown-divider"></div>
                    <!-- Below 1024 the rail and tab bar have no room for the sidebar's legal links. -->
                    <a routerLink="/privacy-policy" class="dropdown-item dropdown-item--legal" role="menuitem">Privacy policy</a>
                    <a routerLink="/terms-and-conditions" class="dropdown-item dropdown-item--legal" role="menuitem">Terms and conditions</a>
                    <div class="dropdown-divider dropdown-item--legal"></div>
                    <button type="button" class="dropdown-item text-danger" role="menuitem" (click)="logout()">Sign out</button>
                  </div>
                }
              </div>
            } @else {
              <a routerLink="/login" [queryParams]="{ redirectUrl: router.url }" class="nav-link">Sign in</a>
              <a routerLink="/register" class="btn-primary">Sign up</a>
            }
          </div>
        }
      </header>
    `,
    styles: [`
    .anon-banner {
      width: 100%;
      background-color: var(--ink);
      color: var(--paper);
      font-size: var(--fs-sm);
      font-weight: 600;
      display: flex;
      justify-content: center;
      position: fixed;
      top: 0;
      left: 0;
      z-index: 1001;
    }
    .anon-banner-content {
      display: flex;
      align-items: center;
      gap: var(--sp-md);
      padding: var(--sp-sm) var(--sp-md);
    }
    .btn-disable-anon {
      background: transparent;
      border: 1px solid var(--paper);
      color: var(--paper);
      border-radius: var(--r-soft);
      padding: var(--sp-xs) var(--sp-sm);
      font-size: var(--fs-label);
      font-weight: 600;
      cursor: pointer;
    }
    .btn-disable-anon:hover {
      background: var(--paper);
      color: var(--ink);
    }
    .navbar {
      /* viewport-fit=cover: the bar runs under the status bar and pads its content below it.
         The height follows --header-height (56px on phones), which the layout offsets by. */
      height: calc(var(--header-height) + var(--safe-top));
      padding-top: var(--safe-top);
      width: 100%;
      position: fixed;
      top: 0;
      left: 0;
      background-color: var(--paper);
      border-bottom: 1px solid var(--rule);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-left: var(--sp-lg);
      padding-right: var(--sp-lg);
      z-index: 1000;
      transition: top 0.2s;
    }
    .navbar.has-banner {
      top: 30px;
    }

    .navbar-left, .navbar-right {
      display: flex;
      align-items: center;
      flex: 1;
    }

    .navbar-right {
      justify-content: flex-end;
      gap: var(--sp-lg);
    }

    .navbar-center {
      flex: 2;
      display: flex;
      justify-content: center;
    }

    .icon-link {
      display: none;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      color: var(--ink);
      border-radius: var(--r-round);
    }
    .icon-link:hover { background: var(--hover); }

    .logo {
      font-size: var(--fs-lg);
      font-weight: 800;
      letter-spacing: -0.03em;
      color: var(--ink);
      text-decoration: none;
      text-transform: uppercase;
      display: inline-flex;
      align-items: center;
      gap: var(--sp-xs);
    }

    .logo-mark {
      height: 1.1em;
      width: auto;
      flex-shrink: 0;
    }

    .logo-dot {
      fill: var(--signal);
    }

    .search-bar {
      display: flex;
      align-items: center;
      background-color: var(--paper);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      padding: var(--sp-sm) var(--sp-md);
      width: 100%;
      max-width: 400px;
      transition: border-color 0.2s;
    }

    .search-bar:focus-within {
      border-color: var(--ink);
    }

    .search-bar svg {
      color: var(--muted);
      margin-right: var(--sp-sm);
    }

    .search-bar input {
      background: transparent;
      border: none;
      color: var(--ink);
      width: 100%;
      font-size: var(--fs-sm);
      font-family: inherit;
    }
    /* A touch screen wide enough for this field (a tablet in landscape) zooms on focus below 16px (A-21). */
    @media (pointer: coarse) {
      .search-bar input { font-size: var(--fs-base); }
    }

    .search-bar input::placeholder {
      color: var(--muted);
    }

    .btn-create-post {
      display: flex;
      align-items: center;
      gap: var(--sp-sm);
      background-color: transparent;
      color: var(--ink);
      border: 1px solid var(--rule);
      padding: var(--sp-sm) var(--sp-md);
      font-size: var(--fs-label);
      font-weight: 600;
      transition: background-color 0.2s, color 0.2s, border-color 0.2s, opacity 0.2s;
      cursor: pointer;
    }

    .btn-create-post:hover {
      border-color: var(--ink);
      background-color: var(--ink);
      color: var(--paper);
    }

    .btn-primary {
      background-color: var(--ink);
      color: var(--paper);
      padding: var(--sp-sm) var(--sp-md);
      font-size: var(--fs-label);
      font-weight: 600;
      text-decoration: none;
      border: 1px solid var(--ink);
      transition: opacity 0.2s;
    }

    .btn-primary:hover {
      opacity: 0.8;
    }

    /* Centred, so the 44px coarse-pointer minimum does not push the text up (R-08). */
    .nav-link, .btn-primary {
      white-space: nowrap; /* "Sign in" broke onto two lines at 390 */
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .nav-link {
      color: var(--ink);
      font-weight: 600;
      text-decoration: none;
      font-size: var(--fs-label);
    }
    .nav-link:hover { opacity: 0.7; }

    .avatar-container {
      position: relative;
    }

    .avatar-trigger {
      display: block;
      padding: 0;
      border: none;
      background: transparent;
      border-radius: var(--r-round);
      cursor: pointer;
    }

    .avatar-circle {
      width: 36px;
      height: 36px;
      border-radius: var(--r-round);
      background-color: var(--ink);
      color: var(--paper);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: var(--fs-sm);
      object-fit: cover;
    }

    .avatar-img {
      width: 36px;
      height: 36px;
    }

    .anon-avatar {
      background-color: var(--muted);
      color: var(--paper);
    }

    .dropdown-menu {
      position: absolute;
      top: 45px;
      right: 0;
      background-color: var(--paper);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      min-width: 150px;
      display: flex;
      flex-direction: column;
      z-index: 1000;
    }

    .dropdown-item {
      padding: var(--sp-md);
      color: var(--ink);
      font-size: var(--fs-label);
      font-weight: 600;
      cursor: pointer;
      display: block;
      text-decoration: none;
      width: 100%;
      background: transparent;
      border: none;
      text-align: left;
      font-family: inherit;
    }

    .dropdown-item:hover {
      background-color: var(--ink);
      color: var(--paper);
    }

    .dropdown-divider {
      height: 1px;
      background-color: var(--rule);
    }

    .text-danger {
      color: var(--danger);
    }
    .text-danger:hover {
      background-color: var(--danger);
      color: var(--on-danger);
    }

    @media (min-width: 1024px) {
      .dropdown-item--legal { display: none; }
    }

    @media (max-width: 1023px) {
      .navbar { padding: 0 var(--sp-md); padding-top: var(--safe-top); }
      .navbar-center { display: none; }
      .icon-link { display: inline-flex; }
      .navbar-right { gap: var(--sp-md); }
      .btn-create-post span { display: none; }
    }

    @media (max-width: 767px) {
      .btn-create-post {
        width: 44px;
        height: 44px;
        border-radius: var(--r-round);
        padding: 0;
        justify-content: center;
        border: none;
      }
      .navbar-right { gap: var(--sp-sm); }
    }
  `]
})
export class AppHeaderComponent implements OnInit {
  loading = true;
  dropdownOpen = false;
  searchQuery = '';
  isAnonymousMode = false;

  constructor(
    public authService: AuthService,
    private anonymousBrowsingService: AnonymousBrowsingService,
    public router: Router,
    public shell: ShellService
  ) {}

  ngOnInit(): void {
    // Initial fetch if not already done by something else
    this.authService.checkAuth().subscribe();

    this.anonymousBrowsingService.isAnonymousMode$.subscribe(isAnon => {
      this.isAnonymousMode = isAnon;
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.avatar-container')) {
      this.dropdownOpen = false;
    }
  }

  toggleDropdown(event: Event) {
    event.stopPropagation();
    this.dropdownOpen = !this.dropdownOpen;
  }

  /**
   * WCAG 2.5.3 (H-02): when the button shows initials, its name starts with them, so a
   * voice-control user can say what they see ("click AD").
   */
  accountMenuLabel(user: { username: string; displayName?: string | null; avatarUrl?: string | null }): string {
    if (this.isAnonymousMode || user.avatarUrl) return 'Account menu';
    return `${this.getInitials(user.displayName || user.username)}, account menu`;
  }

  getInitials(name: string): string {
    if (!name) return '?';
    return name.substring(0, 2).toUpperCase();
  }

  onSearch() {
    if (this.searchQuery.trim()) {
      this.router.navigate(['/search'], { queryParams: { q: this.searchQuery } });
      this.searchQuery = '';
    }
  }

  toggleAnonymousMode() {
    this.anonymousBrowsingService.toggleAnonymousMode();
    this.dropdownOpen = false;
  }

  onCreatePostClick() {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    this.router.navigate(['/posts/new']);
  }

  logout(): void {
    this.dropdownOpen = false;
    this.authService.logout();
  }
}
