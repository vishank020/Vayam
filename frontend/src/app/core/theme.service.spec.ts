import { BehaviorSubject, of } from 'rxjs';
import { AuthService } from './auth.service';
import { SettingsService, UserSettingsResponse } from './settings.service';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;
  let auth: { currentUser$: BehaviorSubject<unknown> };
  let settings: jasmine.SpyObj<SettingsService>;

  function mockPrefersDark(matches: boolean): void {
    spyOn(window, 'matchMedia').and.returnValue({ matches } as MediaQueryList);
  }

  beforeEach(() => {
    auth = { currentUser$: new BehaviorSubject<unknown>(null) };
    settings = jasmine.createSpyObj<SettingsService>('SettingsService', ['updateSettings']);
    settings.updateSettings.and.returnValue(of({} as UserSettingsResponse));
    service = new ThemeService(auth as unknown as AuthService, settings);
    document.body.classList.remove('dark-theme');
    localStorage.removeItem('cc-theme');
  });

  afterEach(() => {
    document.body.classList.remove('dark-theme');
    localStorage.removeItem('cc-theme');
  });

  it('keeps the light-first root for the light theme', () => {
    mockPrefersDark(true);
    const emitted: string[] = [];
    service.themeChanged$.subscribe(theme => emitted.push(theme));

    service.applyTheme('light');

    expect(document.body.classList.contains('dark-theme')).toBeFalse();
    expect(localStorage.getItem('cc-theme')).toBe('light');
    expect(emitted).toEqual(['light']);
  });

  it('adds the derived dark theme class', () => {
    mockPrefersDark(false);

    service.applyTheme('dark');

    expect(document.body.classList.contains('dark-theme')).toBeTrue();
    expect(localStorage.getItem('cc-theme')).toBe('dark');
  });

  it('follows a dark OS preference when the theme is system', () => {
    mockPrefersDark(true);

    service.applyTheme('system');

    expect(document.body.classList.contains('dark-theme')).toBeTrue();
    expect(localStorage.getItem('cc-theme')).toBe('system');
  });

  it('stays light under a light OS preference when the theme is system', () => {
    mockPrefersDark(false);

    service.applyTheme('system');

    expect(document.body.classList.contains('dark-theme')).toBeFalse();
  });

  it('toggles from the applied class, not from the stored preference', () => {
    mockPrefersDark(false);
    document.body.classList.add('dark-theme');

    service.toggleTheme();

    expect(document.body.classList.contains('dark-theme')).toBeFalse();
    expect(localStorage.getItem('cc-theme')).toBe('light');
  });

  it('persists the toggled theme for a signed-in user', () => {
    mockPrefersDark(false);
    auth.currentUser$.next({ id: 'user-1' });
    document.body.classList.add('dark-theme');

    service.toggleTheme();

    expect(settings.updateSettings).toHaveBeenCalledOnceWith({ theme: 'light' });
  });
});
