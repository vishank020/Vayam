import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterOutlet, NavigationCancel, NavigationEnd, NavigationError, Router, ActivatedRoute } from '@angular/router';
import { AppHeaderComponent } from './app-header/app-header.component';
import { AppSidebarComponent } from './app-sidebar/app-sidebar.component';
import { ToastContainerComponent } from './shared/toast-container/toast-container.component';
import { BottomNavComponent } from './shared/bottom-nav/bottom-nav.component';
import { AnonymousExitModalComponent } from './shared/anonymous-exit-modal/anonymous-exit-modal.component';
import { SignInSheetComponent } from './shared/components/sign-in-sheet.component';
import { ShareDmModalComponent } from './shared/components/share-dm-modal.component';
import { ShareService } from './core/share.service';
import { AuthService } from './core/auth.service';
import { SettingsService } from './core/settings.service';
import { ThemeService } from './core/theme.service';
import { SeoService } from './core/seo.service';
import { ShellService, shellOf } from './core/shell.service';

@Component({
    selector: 'app-root',
    imports: [RouterOutlet, AppHeaderComponent, AppSidebarComponent, ToastContainerComponent, AnonymousExitModalComponent, BottomNavComponent, SignInSheetComponent, ShareDmModalComponent],
    template: `
    <app-header></app-header>
    <div class="app-layout" [class.shell-pending]="!shell.resolved" [class.chrome-focus]="shell.current.chrome === 'focus'"
      [class.chrome-auth]="shell.current.chrome === 'auth'" [class.chrome-landing]="shell.current.chrome === 'landing'"
      [class.flush]="shell.current.flush">
      <!-- The landing page sits in front of the app, so it has no app navigation (A-22, W5-16). -->
      @if (shell.current.chrome === 'app' || shell.current.chrome === 'focus') {
        <app-sidebar></app-sidebar>
      }
      <main class="main-content">
        <router-outlet></router-outlet>
      </main>
    </div>
    <app-toast-container></app-toast-container>
    <app-anonymous-exit-modal></app-anonymous-exit-modal>
    @if (shell.resolved && shell.current.chrome === 'app') {
      <app-bottom-nav></app-bottom-nav>
    }
    <app-sign-in-sheet></app-sign-in-sheet>
    @if (shareService.messageShare; as s) {
      <app-share-dm-modal
        [postId]="s.postId"
        [postTitle]="s.title"
        (close)="shareService.closeMessageShare()"
      ></app-share-dm-modal>
    }
    `,
    styles: [`
    :host { display: block; }
    .app-layout {
      display: flex;
      margin-top: var(--header-height);
    }
    /* Not drawn until the route's chrome is known (ShellService.resolved). */
    .app-layout.shell-pending { visibility: hidden; }
    .main-content {
      flex: 1;
      /* A flex item's default min-width is its min-content, so one unbreakable line
         (nowrap text, a table) used to widen the whole page (W5-02, R-01). */
      min-width: 0;
      margin-left: var(--sidebar-width);
      min-height: var(--shell-height);
      padding: var(--sp-lg);
      box-sizing: border-box;
      background-color: var(--paper);
    }
    /* Sidebar at ≥1024, rail at 768–1023, tab bar below 768 (A-19). */
    @media (max-width: 1023px) {
      .main-content {
        margin-left: var(--rail-width);
        padding: var(--sp-md);
      }
    }
    @media (max-width: 767px) {
      .main-content {
        margin-left: 0;
        padding-bottom: calc(var(--tabbar-height) + var(--safe-bottom));
      }
      /* Focused tasks have no tab bar to clear, only the home indicator (W5-08). */
      .chrome-focus .main-content { padding-bottom: calc(var(--sp-md) + var(--safe-bottom)); }
    }
    /* Sign-in pages: no sidebar or rail; the page centres its own card.
       The landing page is centred on the window and draws its own footer (W5-16, L-02). */
    .chrome-auth .main-content,
    .chrome-landing .main-content { margin-left: 0; padding: 0; }
    /* The route owns the whole area under the header (chat). */
    .flush .main-content { padding: 0; }
  `]
})
export class AppComponent implements OnInit {

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private authService: AuthService,
    private settingsService: SettingsService,
    private router: Router,
    private route: ActivatedRoute,
    private seoService: SeoService,
    private themeService: ThemeService,
    public shareService: ShareService,
    public shell: ShellService
  ) {
    this.router.events.subscribe(e => {
      if (e instanceof NavigationEnd) {
        this.shell.set(shellOf(this.router.routerState.snapshot.root));
        this.updateSeoFromRoute();
      } else if ((e instanceof NavigationCancel || e instanceof NavigationError) && !this.shell.resolved) {
        // A first navigation that never lands must still reveal the shell.
        this.shell.set(shellOf(this.router.routerState.snapshot.root));
      }
    });
  }

  private updateSeoFromRoute(): void {
    let activated = this.route;
    while (activated.firstChild) {
      activated = activated.firstChild;
    }
    const data = activated.snapshot.data;
    if (data['title'] && data['description']) {
      this.seoService.updateMeta(data['title'], data['description']);
    }
  }

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.authService.currentUser$.subscribe(user => {
        if (user) {
          this.settingsService.getSettings().subscribe({
            next: (settings) => {
              this.themeService.applyTheme(settings.theme);
              this.themeService.applyAccent(settings.accentColor);
            }
          });
        } else {
          const savedTheme = localStorage.getItem('cc-theme');
          this.themeService.applyTheme(savedTheme ?? 'system');
          this.themeService.applyAccent(null);
        }
      });
    }
  }
}
