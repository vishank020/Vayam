import { fakeAsync, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { SettingsPageComponent } from './settings-page.component';
import { SettingsService, UserSettingsResponse } from '../../../../core/settings.service';
import { AnonymousBrowsingService } from '../../../../core/anonymous-browsing.service';
import { AuthService } from '../../../../core/auth.service';
import { ThemeService } from '../../../../core/theme.service';
import { ToastService } from '../../../../core/toast.service';

/**
 * Settings writes are optimistic. These specs pin the two behaviours that used
 * to be broken: a burst of clicks must coalesce into one request, and a failed
 * request must put the control back to the value the server confirmed.
 */
describe('SettingsPageComponent settings saves', () => {
  let component: SettingsPageComponent;
  let settingsService: jasmine.SpyObj<SettingsService>;
  let anonymousBrowsing: jasmine.SpyObj<AnonymousBrowsingService>;
  let themeService: jasmine.SpyObj<ThemeService>;
  let toastService: jasmine.SpyObj<ToastService>;
  let authService: jasmine.SpyObj<AuthService>;

  const serverSettings: UserSettingsResponse = {
    theme: 'dark',
    accentColor: '#4a6cf7',
    notifyComments: true,
    notifyReplies: true,
    notifyMentions: true,
    notifyFollows: true,
    notifySystem: true,
    showEmail: false,
    showWebsite: true,
    showLocation: true,
    allowDiscovery: true,
    allowFollowRequests: true,
    anonymousBrowsing: false,
  };

  beforeEach(() => {
    settingsService = jasmine.createSpyObj<SettingsService>('SettingsService', [
      'getSettings',
      'updateSettings',
    ]);
    anonymousBrowsing = jasmine.createSpyObj<AnonymousBrowsingService>('AnonymousBrowsingService', [
      'setAnonymousMode',
    ]);
    themeService = jasmine.createSpyObj<ThemeService>('ThemeService', ['applyTheme', 'applyAccent']);
    toastService = jasmine.createSpyObj<ToastService>('ToastService', ['showError', 'showSuccess']);
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['deleteAccount', 'logout', 'logoutEverywhere']);

    settingsService.getSettings.and.returnValue(of({ ...serverSettings }));
    settingsService.updateSettings.and.returnValue(of({ ...serverSettings }));

    component = new SettingsPageComponent(
      settingsService,
      authService,
      anonymousBrowsing,
      {} as Router,
      themeService,
      toastService,
    );
    component.loadSettings();
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  it('sends one request for a burst of toggles, using the final value', fakeAsync(() => {
    component.settings!.notifyComments = false;
    component.onToggleChange('notifyComments', false);
    component.settings!.notifyComments = true;
    component.onToggleChange('notifyComments', true);
    component.settings!.notifyComments = false;
    component.onToggleChange('notifyComments', false);
    component.settings!.notifyComments = true;
    component.onToggleChange('notifyComments', true);
    component.settings!.notifyComments = false;
    component.onToggleChange('notifyComments', false);

    tick(299);
    expect(settingsService.updateSettings).not.toHaveBeenCalled();

    tick(1);
    expect(settingsService.updateSettings).toHaveBeenCalledTimes(1);
    expect(settingsService.updateSettings).toHaveBeenCalledWith({ notifyComments: false });

    component.ngOnDestroy();
  }));

  it('restores the confirmed value when the save fails', fakeAsync(() => {
    settingsService.updateSettings.and.returnValue(throwError(() => ({ status: 500 })));

    component.settings!.notifyComments = false;
    component.onToggleChange('notifyComments', false);
    tick(300);

    expect(component.settings!.notifyComments).toBeTrue();
    expect(toastService.showError).toHaveBeenCalled();
    component.ngOnDestroy();
  }));

  it('routes the anonymous-browsing toggle through the same debounced path and reverts it', fakeAsync(() => {
    settingsService.updateSettings.and.returnValue(throwError(() => ({ status: 500 })));

    component.toggleAnonymousMode(true);
    expect(component.isAnonymousMode).toBeTrue();
    expect(anonymousBrowsing.setAnonymousMode).toHaveBeenCalledWith(true);

    tick(299);
    expect(settingsService.updateSettings).not.toHaveBeenCalled();

    tick(1);
    expect(settingsService.updateSettings).toHaveBeenCalledOnceWith({ anonymousBrowsing: true });
    expect(component.isAnonymousMode).toBeFalse();
    expect(component.settings!.anonymousBrowsing).toBeFalse();
    expect(anonymousBrowsing.setAnonymousMode).toHaveBeenCalledWith(false);

    component.ngOnDestroy();
  }));

  it('reapplies the confirmed theme when a theme save fails', fakeAsync(() => {
    settingsService.updateSettings.and.returnValue(throwError(() => ({ status: 500 })));

    component.settings!.theme = 'light';
    component.onThemeChange();
    expect(themeService.applyTheme).toHaveBeenCalledWith('light');

    tick(300);
    expect(component.settings!.theme).toBe('dark');
    expect(themeService.applyTheme).toHaveBeenCalledWith('dark');
    component.ngOnDestroy();
  }));

  it('offers a retry when the settings fail to load, and recovers (SET-14)', () => {
    settingsService.getSettings.and.returnValue(throwError(() => new Error('offline')));
    component.settings = null;
    component.loadSettings();
    expect(component.settingsLoading).toBeFalse();
    expect(component.settingsLoadFailed).toBeTrue();

    settingsService.getSettings.and.returnValue(of({ ...serverSettings }));
    component.loadSettings();
    expect(component.settingsLoadFailed).toBeFalse();
    expect((component.settings as UserSettingsResponse | null)?.theme).toBe('dark');
  });

  it('requires the exact username and a password before enabling deletion', () => {
    component.currentUser = { username: 'alice' };
    authService.deleteAccount.and.returnValue(of(void 0));

    expect(component.canDeleteAccount()).toBeFalse();

    component.deleteConfirmation = 'alice';
    expect(component.canDeleteAccount()).toBeFalse();

    component.deletePassword = 'secret';
    expect(component.canDeleteAccount()).toBeTrue();

    component.deleteConfirmation = 'ALICE';
    expect(component.canDeleteAccount()).toBeFalse();

    component.deleteConfirmation = 'alice';
    component.deleteAccount();
    expect(authService.deleteAccount).toHaveBeenCalledOnceWith('secret');
  });

  it('signs out everywhere through the auth service (H-01d)', () => {
    component.logoutEverywhere();
    expect(authService.logoutEverywhere).toHaveBeenCalledTimes(1);
    expect(authService.logout).not.toHaveBeenCalled();
  });

  it('logs out after a successful account deletion', () => {
    component.currentUser = { username: 'alice' };
    component.deleteConfirmation = 'alice';
    component.deletePassword = 'secret';
    authService.deleteAccount.and.returnValue(of(void 0));

    component.deleteAccount();

    expect(authService.deleteAccount).toHaveBeenCalledOnceWith('secret');
    expect(authService.logout).toHaveBeenCalled();
    expect(component.deleteLoading).toBeFalse();
  });

  it('shows the wrong-password message and keeps the session on a 401', () => {
    component.currentUser = { username: 'alice' };
    component.deleteConfirmation = 'alice';
    component.deletePassword = 'wrong';
    authService.deleteAccount.and.returnValue(throwError(() => ({ status: 401 })));

    component.deleteAccount();

    expect(component.deleteError).toBe('Current password is incorrect.');
    expect(component.deleteLoading).toBeFalse();
    expect(authService.logout).not.toHaveBeenCalled();
  });
});

/** W5-13 (R-12): each settings section has its own URL. */
describe('SettingsPageComponent sections', () => {
  function create(section: string | null) {
    const router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    const auth = jasmine.createSpyObj<AuthService>('AuthService', ['checkAuth']);
    auth.checkAuth.and.returnValue(of(null));
    const route = { paramMap: of(convertToParamMap(section ? { section } : {})) } as unknown as ActivatedRoute;
    const component = new SettingsPageComponent(
      jasmine.createSpyObj<SettingsService>('SettingsService', ['getSettings', 'updateSettings']),
      auth,
      jasmine.createSpyObj<AnonymousBrowsingService>('AnonymousBrowsingService', ['setAnonymousMode']),
      router,
      jasmine.createSpyObj<ThemeService>('ThemeService', ['applyTheme', 'applyAccent']),
      jasmine.createSpyObj<ToastService>('ToastService', ['showError', 'showSuccess']),
      route,
    );
    component.ngOnInit();
    return { component, router };
  }

  it('shows the list without a section, and Appearance beside it on wide screens', () => {
    const { component } = create(null);
    expect(component.hasSection).toBeFalse();
    expect(component.activeSection).toBe('appearance');
  });

  it('opens the section named in the URL', () => {
    const { component } = create('privacy');
    expect(component.hasSection).toBeTrue();
    expect(component.activeSection).toBe('privacy');
  });

  it('sends an unknown section back to the list', () => {
    const { router } = create('nope');
    expect(router.navigate).toHaveBeenCalledWith(['/settings'], { replaceUrl: true });
  });
});
