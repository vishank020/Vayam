import { Injectable } from '@angular/core';
import { Subject, switchMap, take } from 'rxjs';
import { AuthService } from './auth.service';
import { SettingsService } from './settings.service';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private themeChanged = new Subject<string>();
  themeChanged$ = this.themeChanged.asObservable();

  constructor(
    private authService: AuthService,
    private settingsService: SettingsService
  ) {}

  /**
   * Applies the light-first token layer: `:root` is light and `body.dark-theme`
   * holds the derived dark values. "system" follows the OS preference.
   */
  applyTheme(theme: string): void {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const useDark = theme === 'dark' || (theme === 'system' && prefersDark);
    document.body.classList.toggle('dark-theme', useDark);
    localStorage.setItem('cc-theme', theme);
    this.themeChanged.next(theme);
  }

  toggleTheme(): void {
    const isDark = document.body.classList.contains('dark-theme');
    const theme = isDark ? 'light' : 'dark';
    this.applyTheme(theme);
    this.authService.currentUser$.pipe(
      take(1),
      switchMap(user => {
        if (user) {
          return this.settingsService.updateSettings({ theme });
        }
        return [];
      })
    ).subscribe();
  }
}
