import { Injectable } from '@angular/core';
import { Subject, switchMap, take } from 'rxjs';
import { AuthService } from './auth.service';
import { SettingsService } from './settings.service';

/**
 * The `user_settings.accent_color` column default (V36). Every user who never
 * picked a colour has it stored, so it means "use the theme's --signal".
 */
export const DEFAULT_ACCENT = '#4a6cf7';

const INK = '#121814';
const WHITE = '#FFFFFF';

/** WCAG 2.1 contrast ratio between two `#rrggbb` colours. */
export function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(i => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** White or ink, whichever reads better on the given fill. */
export function textOn(fill: string): string {
  return contrastRatio(fill, WHITE) >= contrastRatio(fill, INK) ? WHITE : INK;
}

export function isCustomAccent(color: string | null | undefined): color is string {
  return !!color && /^#[0-9a-f]{6}$/i.test(color) && color.toLowerCase() !== DEFAULT_ACCENT;
}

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

  /**
   * Points the single accent (`--signal`) at the user's colour, or back at the
   * theme default. Written inline on body so it beats `body.dark-theme`; the
   * derived `--signal-strong`/`--signal-wash` tokens follow automatically.
   */
  applyAccent(color: string | null | undefined): void {
    const style = document.body.style;
    if (!isCustomAccent(color)) {
      style.removeProperty('--signal');
      style.removeProperty('--on-signal');
      return;
    }
    style.setProperty('--signal', color);
    style.setProperty('--on-signal', textOn(color));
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
