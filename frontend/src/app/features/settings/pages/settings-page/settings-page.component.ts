import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SettingsService, UpdateSettingsRequest, UserSettingsResponse } from '../../../../core/settings.service';
import { AnonymousBrowsingService } from '../../../../core/anonymous-browsing.service';
import { AuthService } from '../../../../core/auth.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DEFAULT_ACCENT, ThemeService, contrastRatio, isCustomAccent } from '../../../../core/theme.service';
import { ToastService } from '../../../../core/toast.service';
import { SettingsSkeletonComponent } from '../../../../shared/components/settings-skeleton.component';

export const SETTINGS_SECTIONS = [
  { key: 'appearance', label: 'Appearance' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'privacy', label: 'Privacy and safety' },
  { key: 'account', label: 'Account' },
  { key: 'security', label: 'Security' },
  { key: 'danger', label: 'Danger zone' },
  { key: 'about', label: 'About' },
] as const;
export type SettingsSection = typeof SETTINGS_SECTIONS[number]['key'];

@Component({
    selector: 'app-settings-page',
    imports: [CommonModule, FormsModule, RouterLink, SettingsSkeletonComponent],
    template: `
    <div class="settings-container" [class.has-section]="hasSection">
      <div class="settings-sidebar">
        <h2>Settings</h2>
        <!-- Each section has its own URL (R-12): on phones /settings is this list and a
        section is its own screen; wider screens show both side by side. -->
        <nav class="settings-nav" aria-label="Settings sections">
          @for (sec of SECTIONS; track sec) {
            <a [routerLink]="['/settings', sec.key]" [class.active]="activeSection === sec.key"
            [attr.aria-current]="hasSection && activeSection === sec.key ? 'page' : null">{{ sec.label }}</a>
          }
        </nav>
      </div>

      @if (settingsLoading) {
        <app-settings-skeleton></app-settings-skeleton>
      }

      <!-- SET-14 (H-02): a failed load said so only in a toast and left an empty pane. -->
      @if (!settingsLoading && !settings && settingsLoadFailed) {
        <div class="settings-content settings-load-error" role="alert">
          <p>Your settings could not be loaded.</p>
          <button type="button" class="btn-primary" (click)="loadSettings()">Try again</button>
        </div>
      }

      @if (!settingsLoading && settings) {
        <div class="settings-content">
          <a routerLink="/settings" class="settings-back">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>
            Settings
          </a>
          <!-- Appearance -->
          @if (activeSection === 'appearance') {
            <div class="settings-section">
              <h3>Appearance</h3>
              <p class="section-description">Customize how the application looks to you.</p>
              <div class="setting-item">
                <div class="setting-info">
                  <label for="theme-select">Theme</label>
                  <p id="theme-select-hint">Select your preferred color theme.</p>
                </div>
                <div class="setting-control">
                  <select id="theme-select" aria-describedby="theme-select-hint" [(ngModel)]="settings.theme" (ngModelChange)="onThemeChange()">
                    <option value="system">System default</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label for="accent-color">Accent color</label>
                  <p>Colours links, the primary button, active states and the focus ring.</p>
                  @if (accentContrast !== null && accentContrast < 4.5) {
                    <p class="accent-warning" role="status">
                      This colour is {{ accentContrast | number:'1.1-1' }}:1 against the page; text in it may be hard to read (4.5:1 recommended).
                    </p>
                  }
                </div>
                <div class="setting-control color-picker-control">
                  <input id="accent-color" type="color" [ngModel]="accentPickerValue" (ngModelChange)="onAccentInput($event)" class="color-picker" />
                  @if (hasCustomAccent) {
                    <button type="button" class="btn-secondary btn-inline" (click)="resetAccentColor()">Use theme color</button>
                  }
                </div>
              </div>
            </div>
          }
          <!-- Notifications -->
          @if (activeSection === 'notifications') {
            <div class="settings-section">
              <h3>Notifications</h3>
              <p class="section-description">Manage what events trigger a notification.</p>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Comments</label>
                  <p>Get notified when someone comments on your post.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="Comments" [(ngModel)]="settings.notifyComments" (ngModelChange)="onToggleChange('notifyComments', $event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Replies</label>
                  <p>Get notified when someone replies to your comment.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="Replies" [(ngModel)]="settings.notifyReplies" (ngModelChange)="onToggleChange('notifyReplies', $event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Mentions</label>
                  <p>Get notified when you are &#64;mentioned.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="Mentions" [(ngModel)]="settings.notifyMentions" (ngModelChange)="onToggleChange('notifyMentions', $event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>New followers</label>
                  <p>Get notified when someone follows you.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="New followers" [(ngModel)]="settings.notifyFollows" (ngModelChange)="onToggleChange('notifyFollows', $event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>System notifications</label>
                  <p>Receive notifications about account activity, security alerts, and platform updates.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="System notifications" [(ngModel)]="settings.notifySystem" (ngModelChange)="onToggleChange('notifySystem', $event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
            </div>
          }
          <!-- Privacy and safety -->
          @if (activeSection === 'privacy') {
            <div class="settings-section">
              <h3>Privacy and safety</h3>
              <p class="section-description">Control what information is visible on your profile.</p>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Show location</label>
                  <p>Display your location on your public profile.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="Show location" [(ngModel)]="settings.showLocation" (ngModelChange)="onToggleChange('showLocation', $event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Show website</label>
                  <p>Display your website link on your public profile.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="Show website" [(ngModel)]="settings.showWebsite" (ngModelChange)="onToggleChange('showWebsite', $event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Allow follow requests</label>
                  <p>Other users can send you follow requests.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="Allow follow requests" [(ngModel)]="settings.allowFollowRequests" (ngModelChange)="onToggleChange('allowFollowRequests', $event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Anonymous browsing</label>
                  <p>Browse without creating new activity in this browser. Posting, commenting and other identity-required actions are paused while this is on.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="Anonymous browsing" [ngModel]="isAnonymousMode" (ngModelChange)="toggleAnonymousMode($event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Show email on profile</label>
                  <p>Your email address will be visible on your public profile.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="Show email on profile" [(ngModel)]="settings.showEmail" (ngModelChange)="onToggleChange('showEmail', $event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Allow profile discovery</label>
                  <p>Your profile can appear in search results and suggestions.</p>
                </div>
                <div class="setting-control">
                  <label class="switch">
                    <input type="checkbox" aria-label="Allow profile discovery" [(ngModel)]="settings.allowDiscovery" (ngModelChange)="onToggleChange('allowDiscovery', $event)">
                    <span class="slider"></span>
                  </label>
                </div>
              </div>
            </div>
          }
          <!-- Account -->
          @if (activeSection === 'account') {
            <div class="settings-section">
              <h3>Account</h3>
              <p class="section-description">Update your username and email address.</p>
              <div class="setting-item setting-item--stacked">
                <div class="setting-info">
                  <label>Username</label>
                  <p>Current: <strong>{{ currentUser?.username }}</strong></p>
                </div>
                <div class="setting-control setting-control--wide">
                  <input type="text" [(ngModel)]="newUsername" placeholder="New username" class="settings-input" />
                  <div class="password-field">
                    <input [type]="showUsernamePassword ? 'text' : 'password'" [(ngModel)]="usernamePassword" placeholder="Current password" class="settings-input password-input" />
                    <button type="button" (click)="showUsernamePassword = !showUsernamePassword"
                      class="password-toggle" aria-label="Show password" [attr.aria-pressed]="showUsernamePassword">
                      @if (showUsernamePassword) {
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                          <line x1="1" y1="1" x2="23" y2="23"></line>
                        </svg>
                      }
                      @if (!showUsernamePassword) {
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                          <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                      }
                    </button>
                  </div>
                  <button class="btn-primary" [disabled]="!newUsername || newUsername.length < 3 || !usernamePassword || usernameLoading" (click)="changeUsername()">{{ usernameLoading ? 'Updating...' : 'Update username' }}</button>
                  @if (usernameError) {
                    <div class="error-msg">{{ usernameError }}</div>
                  }
                </div>
              </div>
              <div class="setting-item setting-item--stacked">
                <div class="setting-info setting-info--full">
                  <label>Email</label>
                  <div class="setting-inline">
                    <p class="setting-value">Current: <strong>{{ currentUser?.email || 'Not set' }}</strong></p>
                    @if (currentUser?.email) {
                      <span
                        [ngClass]="currentUser?.emailVerified ? 'badge-success' : 'badge-danger'"
                        class="verification-badge">
                        {{ currentUser?.emailVerified ? 'Verified' : 'Unverified' }}
                      </span>
                    }
                  </div>
                  <p>Current email is used for account-related notifications.</p>
                  @if (currentUser && currentUser.email && !currentUser.emailVerified) {
                    <div class="verify-email-row">
                      <button class="btn-secondary btn-inline"
                        [disabled]="resendLoading" (click)="resendVerificationEmail()">
                        {{ resendLoading ? 'Sending link...' : 'Verify email' }}
                      </button>
                    </div>
                  }
                </div>
                <div class="setting-control setting-control--wide">
                  <input type="email" [(ngModel)]="newEmail" placeholder="New email address" class="settings-input" />
                  <div class="password-field">
                    <input [type]="showEmailPassword ? 'text' : 'password'" [(ngModel)]="emailPassword" placeholder="Current password" class="settings-input password-input" />
                    <button type="button" (click)="showEmailPassword = !showEmailPassword"
                      class="password-toggle" aria-label="Show password" [attr.aria-pressed]="showEmailPassword">
                      @if (showEmailPassword) {
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                          <line x1="1" y1="1" x2="23" y2="23"></line>
                        </svg>
                      }
                      @if (!showEmailPassword) {
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                          <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                      }
                    </button>
                  </div>
                  <button class="btn-primary" [disabled]="!newEmail || !emailPassword || emailLoading" (click)="changeEmail()">{{ emailLoading ? 'Updating...' : 'Update email' }}</button>
                  @if (emailError) {
                    <div class="error-msg">{{ emailError }}</div>
                  }
                </div>
              </div>
            </div>
          }
          <!-- Security -->
          @if (activeSection === 'security') {
            <div class="settings-section">
              <h3>Security</h3>
              <p class="section-description">Manage your password and account access.</p>
              <div class="setting-item setting-item--stacked">
                <div class="setting-info">
                  <label>Change password</label>
                </div>
                <div class="setting-control setting-control--wide">
                  <div class="password-field">
                    <input [type]="showCurrentPassword ? 'text' : 'password'" [(ngModel)]="currentPassword" placeholder="Current password" class="settings-input password-input" />
                    <button type="button" (click)="showCurrentPassword = !showCurrentPassword"
                      class="password-toggle" aria-label="Show password" [attr.aria-pressed]="showCurrentPassword">
                      @if (showCurrentPassword) {
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                          <line x1="1" y1="1" x2="23" y2="23"></line>
                        </svg>
                      }
                      @if (!showCurrentPassword) {
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                          <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                      }
                    </button>
                  </div>
                  <div class="password-field">
                    <input [type]="showNewPassword ? 'text' : 'password'" [(ngModel)]="newPassword" placeholder="New password" class="settings-input password-input" />
                    <button type="button" (click)="showNewPassword = !showNewPassword"
                      class="password-toggle" aria-label="Show password" [attr.aria-pressed]="showNewPassword">
                      @if (showNewPassword) {
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                          <line x1="1" y1="1" x2="23" y2="23"></line>
                        </svg>
                      }
                      @if (!showNewPassword) {
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                          <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                      }
                    </button>
                  </div>
                  @if (newPassword && !PASSWORD_PATTERN.test(newPassword)) {
                    <small class="field-error">
                      Password must be 8-100 characters and contain at least one uppercase, lowercase, digit, and special character (&#64;$!%*?&._#-).
                    </small>
                  }
                  <div class="password-field">
                    <input [type]="showConfirmPassword ? 'text' : 'password'" [(ngModel)]="confirmPassword" placeholder="Confirm new password" class="settings-input password-input" />
                    <button type="button" (click)="showConfirmPassword = !showConfirmPassword"
                      class="password-toggle" aria-label="Show password" [attr.aria-pressed]="showConfirmPassword">
                      @if (showConfirmPassword) {
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                          <line x1="1" y1="1" x2="23" y2="23"></line>
                        </svg>
                      }
                      @if (!showConfirmPassword) {
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                          <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                      }
                    </button>
                  </div>
                  @if (confirmPassword && newPassword !== confirmPassword) {
                    <small class="field-error">
                      Passwords do not match.
                    </small>
                  }
                  <button class="btn-primary" [disabled]="!canChangePassword() || passwordLoading" (click)="changePassword()">{{ passwordLoading ? 'Updating...' : 'Update password' }}</button>
                  @if (passwordError) {
                    <div class="error-msg">{{ passwordError }}</div>
                  }
                </div>
              </div>
              <div class="setting-item setting-item--stacked">
                <div class="setting-info">
                  <label>Two-factor authentication (2FA)</label>
                  <p>Protect your account with an extra layer of security using an authenticator app.</p>
                </div>
                <div class="setting-control setting-control--full">
                  @if (!currentUser?.isTotpEnabled && !is2faSetup) {
                    <div>
                      <button class="btn-primary" (click)="start2faSetup()">Turn on 2FA</button>
                    </div>
                  }
                  @if (is2faSetup && !currentUser?.isTotpEnabled) {
                    <div class="totp-setup">
                      <p class="totp-hint">Scan this QR code with your authenticator app (e.g. Google Authenticator, Authy).</p>
                      @if (qrCodeImage) {
                        <img [src]="qrCodeImage" alt="QR code" class="totp-qr" />
                      }
                      <p class="totp-secret">Secret: {{ totpSecret }}</p>
                      <div class="totp-code-form">
                        <input type="text" [(ngModel)]="totpCode" placeholder="Enter 6-digit code" class="settings-input" maxlength="6" />
                        <button class="btn-primary" [disabled]="totpCode.length !== 6" (click)="enable2fa()">Verify and enable</button>
                        <button class="btn-danger" (click)="is2faSetup = false">Cancel</button>
                        @if (twoFactorError) {
                          <div class="error-msg">{{ twoFactorError }}</div>
                        }
                      </div>
                    </div>
                  }
                  @if (currentUser?.isTotpEnabled) {
                    <div class="totp-enabled">
                      <p class="totp-enabled-note">2FA is currently enabled.</p>
                      <div class="totp-disable-row">
                        <input type="text" [(ngModel)]="totpCode" placeholder="Enter 6-digit code to disable" class="settings-input totp-code-input" maxlength="6" />
                        <button class="btn-danger" [disabled]="totpCode.length !== 6" (click)="disable2fa()">Disable</button>
                      </div>
                      @if (twoFactorError) {
                        <div class="error-msg">{{ twoFactorError }}</div>
                      }
                    </div>
                  }
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Sign out</label>
                  <p>Sign out of your account on this device.</p>
                </div>
                <div class="setting-control">
                  <button class="btn-danger" (click)="logout()">Sign out</button>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Sign out everywhere</label>
                  <p>Sign out on every device, this one included. Use this if you think someone else is signed in.</p>
                </div>
                <div class="setting-control">
                  <button class="btn-danger" (click)="logoutEverywhere()">Sign out everywhere</button>
                </div>
              </div>
            </div>
          }
          <!-- Danger zone -->
          @if (activeSection === 'danger') {
            <div class="settings-section">
              <h3>Danger zone</h3>
              <p class="section-description">Permanently delete your account and everything you own.</p>
              <div class="danger-zone">
                <h4>Delete account</h4>
                <p>
                  This removes your profile, posts, comments, questions, answers, communities you own,
                  direct messages and settings. It cannot be undone.
                </p>
                <div class="danger-field">
                  <label for="delete-confirmation">Type <strong>{{ currentUser?.username }}</strong> to confirm</label>
                  <input id="delete-confirmation" type="text" [(ngModel)]="deleteConfirmation"
                    class="settings-input" autocomplete="off" />
                </div>
                <div class="danger-field">
                  <label for="delete-password">Current password</label>
                  <input id="delete-password" type="password" [(ngModel)]="deletePassword"
                    class="settings-input" autocomplete="current-password" />
                </div>
                @if (deleteError) {
                  <div class="error-msg">{{ deleteError }}</div>
                }
                <button type="button" class="btn-danger" [disabled]="!canDeleteAccount()" (click)="deleteAccount()">
                  {{ deleteLoading ? 'Deleting…' : 'Permanently delete my account' }}
                </button>
              </div>
            </div>
          }
          <!-- About -->
          @if (activeSection === 'about') {
            <div class="settings-section">
              <h3>About</h3>
              <p class="section-description">Application information and legal documents.</p>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Version</label>
                  <p>Current application version.</p>
                </div>
                <div class="setting-control">
                  <span class="version-label">v1.0.0</span>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Build</label>
                  <p>Build information.</p>
                </div>
                <div class="setting-control">
                  <span class="version-label">2026.1</span>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Privacy policy</label>
                  <p>How we handle your data.</p>
                </div>
                <div class="setting-control">
                  <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" class="legal-link">Read</a>
                </div>
              </div>
              <div class="setting-item">
                <div class="setting-info">
                  <label>Terms and conditions</label>
                  <p>Rules for using the platform.</p>
                </div>
                <div class="setting-control">
                  <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer" class="legal-link">Read</a>
                </div>
              </div>
            </div>
          }
          <div role="status" aria-live="polite">
            @if (saveStatus) {
              <div class="save-status">
                {{ saveStatus }}
              </div>
            }
          </div>
        </div>
      }
    </div>
    `,
    styles: [`
    .settings-container {
      max-width: var(--container-wide);
      margin: var(--sp-xl) auto;
      padding: 0 var(--sp-md);
      display: flex;
      gap: var(--sp-2xl);
      align-items: flex-start;
    }

    .settings-sidebar {
      flex: 0 0 250px;
    }

    .settings-sidebar h2 {
      margin: 0 0 var(--sp-lg);
      font-size: var(--fs-xl);
      color: var(--ink);
      font-weight: 800;
      letter-spacing: -0.02em;
    }

    .settings-nav {
      display: flex;
      flex-direction: column;
      gap: var(--sp-sm);
    }

    .settings-nav a {
      text-decoration: none;
      background: none;
      border: none;
      text-align: left;
      padding: var(--sp-md);
      font-size: var(--fs-base);
      font-weight: 600;
      color: var(--muted);
      border-radius: var(--r-soft);
      cursor: pointer;
      transition: background-color 0.2s, color 0.2s, border-color 0.2s, opacity 0.2s;
    }

    .settings-nav a:hover {
      background: var(--hover);
      color: var(--ink);
    }

    .settings-nav a.active {
      background: var(--ink);
      color: var(--paper);
    }

    .settings-back { display: none; }
    .settings-loading { text-align: center; color: var(--muted); padding: var(--sp-2xl) var(--sp-md); font-size: var(--fs-base); }
    .settings-content {
      flex: 1;
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      padding: var(--sp-2xl);
      min-height: 400px;
    }

    .settings-section h3 {
      margin: 0 0 var(--sp-sm);
      font-size: var(--fs-lg);
      color: var(--ink);
      font-weight: 800;
    }

    .section-description {
      color: var(--muted);
      font-size: var(--fs-base);
      margin: 0 0 var(--sp-xl);
      padding-bottom: var(--sp-md);
      border-bottom: 1px solid var(--rule);
    }

    .setting-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--sp-lg) 0;
      border-bottom: 1px solid var(--rule);
    }

    .setting-item:last-child {
      border-bottom: none;
    }

    .color-picker-control {
      display: flex;
      align-items: center;
      gap: var(--sp-sm);
    }

    .accent-warning {
      color: var(--danger);
      margin-top: var(--sp-xs);
    }

    .setting-item--stacked {
      flex-direction: column;
      align-items: flex-start;
      gap: var(--sp-md);
    }

    .setting-control--wide {
      width: 100%;
      max-width: 400px;
      display: flex;
      flex-direction: column;
      gap: var(--sp-md);
    }

    .setting-control--full {
      width: 100%;
      max-width: 400px;
    }

    .setting-info--full {
      width: 100%;
    }

    .setting-inline {
      display: flex;
      align-items: center;
      gap: var(--sp-sm);
      margin-bottom: var(--sp-sm);
    }

    .setting-value {
      margin: 0;
    }

    .verification-badge {
      font-size: var(--fs-label);
      padding: var(--sp-xs) var(--sp-sm);
      border-radius: var(--r-soft);
      font-weight: 600;
    }

    .verify-email-row {
      margin-top: var(--sp-md);
    }

    .btn-inline {
      font-size: var(--fs-sm);
      padding: var(--sp-xs) var(--sp-md);
      text-transform: none;
      letter-spacing: normal;
    }

    .field-error {
      color: var(--danger);
      font-size: var(--fs-sm);
      display: block;
      margin-top: calc(var(--sp-xs) * -1);
    }

    .totp-setup {
      display: flex;
      flex-direction: column;
      gap: var(--sp-md);
      background: var(--paper);
      padding: var(--sp-md);
      border-radius: var(--r-soft);
      border: 1px solid var(--rule);
    }

    .totp-hint {
      margin: 0;
      font-size: var(--fs-sm);
    }

    .totp-qr {
      width: 200px;
      height: 200px;
      align-self: center;
    }

    .totp-secret {
      margin: 0;
      font-size: var(--fs-sm);
      color: var(--muted);
      text-align: center;
    }

    .totp-code-form {
      display: flex;
      flex-direction: column;
      gap: var(--sp-sm);
    }

    .totp-enabled {
      display: flex;
      flex-direction: column;
      gap: var(--sp-md);
    }

    .totp-enabled-note {
      margin: 0;
      font-size: var(--fs-sm);
      color: var(--success-strong);
      font-weight: 600;
    }

    .totp-disable-row {
      display: flex;
      gap: var(--sp-sm);
    }

    .totp-code-input {
      flex: 1;
    }

    .setting-info label {
      display: block;
      font-weight: 700;
      color: var(--ink);
      margin-bottom: var(--sp-xs);
      font-size: var(--fs-base);
    }

    .setting-info p {
      margin: 0;
      color: var(--muted);
      font-size: var(--fs-sm);
    }

    .setting-control select {
      /* No size set fell back to the browser's 13.33px, which iOS zooms on focus (A-21). */
      font-size: var(--fs-base);
      padding: var(--sp-sm) var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      background: var(--paper);
      color: var(--ink);
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
    }

    .setting-control select:focus {
      border-color: var(--ink);
    }

    .version-label {
      font-weight: 600;
      color: var(--muted);
      font-size: var(--fs-sm);
    }

    .legal-link {
      color: var(--signal);
      text-decoration: none;
      font-weight: 600;
      font-size: var(--fs-sm);
    }

    .legal-link:hover {
      text-decoration: underline;
    }

    .settings-input {
      padding: var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      font-size: var(--fs-base);
      font-family: inherit;
      background: var(--paper);
      color: var(--ink);
    }

    .settings-input:focus {
      border-color: var(--ink);
    }

    .settings-load-error { display: flex; flex-direction: column; align-items: flex-start; gap: var(--sp-md); }
    .settings-load-error p { margin: 0; color: var(--ink); }
    .btn-primary {
      padding: var(--sp-md);
      background: var(--ink);
      color: var(--paper);
      border: none;
      border-radius: var(--r-soft);
      font-weight: 700;
      cursor: pointer;
      transition: opacity 0.2s;
    }
    .btn-primary:hover:not(:disabled) {
      opacity: 0.9;
    }
    .btn-primary:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .btn-danger {
      padding: var(--sp-md);
      background: var(--danger);
      color: var(--on-danger);
      border: none;
      border-radius: var(--r-soft);
      font-weight: 700;
      cursor: pointer;
      transition: filter 0.2s;
    }
    .btn-danger:hover {
      filter: brightness(0.92);
    }

    .btn-danger:disabled {
      opacity: 0.5;
      cursor: not-allowed;
      filter: none;
    }

    .danger-zone {
      display: flex;
      flex-direction: column;
      gap: var(--sp-md);
      padding: var(--sp-lg);
      border: 1px solid var(--danger);
      border-radius: var(--r-soft);
      background: var(--danger-surface);
    }

    .danger-zone h4 {
      margin: 0;
      color: var(--danger-strong);
      font-size: var(--fs-lg);
    }

    .danger-zone p {
      margin: 0;
      color: var(--muted);
      font-size: var(--fs-sm);
      line-height: 1.5;
    }

    .danger-field {
      display: flex;
      flex-direction: column;
      gap: var(--sp-xs);
    }

    .danger-field label {
      color: var(--ink);
      font-size: var(--fs-sm);
      font-weight: 600;
    }

    .error-msg {
      color: var(--danger);
      font-size: var(--fs-sm);
      font-weight: 600;
    }

    /* Toggle Switch Styles */
    .switch {
      position: relative;
      display: inline-block;
      width: 44px;
      height: 24px;
    }

    .switch input {
      opacity: 0;
      width: 0;
      height: 0;
    }

    .switch input:focus-visible + .slider {
      outline: 2px solid var(--signal);
      outline-offset: 2px;
    }

    .slider {
      position: absolute;
      cursor: pointer;
      top: 0; left: 0; right: 0; bottom: 0;
      background-color: transparent;
      border: 1.5px solid var(--muted);
      transition: background-color .2s, border-color .2s;
      border-radius: var(--r-round);
    }

    .slider:before {
      position: absolute;
      content: "";
      height: 18px;
      width: 18px;
      left: 3px;
      bottom: 3px;
      background-color: var(--muted);
      transition: transform .2s, background-color .2s;
      border-radius: var(--r-round);
    }

    input:checked + .slider {
      background-color: var(--signal);
      border-color: var(--signal);
    }

    input:checked + .slider:before {
      background-color: var(--surface);
      transform: translateX(20px);
    }

    .save-status {
      margin-top: var(--sp-xl);
      padding: var(--sp-md);
      background: var(--success-surface);
      color: var(--success-strong);
      border-radius: var(--r-soft);
      font-weight: 600;
      font-size: var(--fs-sm);
      text-align: center;
      animation: fadeOut 3s forwards;
    }

    @keyframes fadeOut {
      0% { opacity: 1; }
      70% { opacity: 1; }
      100% { opacity: 0; }
    }

    .badge-success { background-color: var(--success-surface); color: var(--success-strong); }
    .badge-danger { background-color: var(--danger-surface); color: var(--danger-strong); }

    @media (max-width: 767px) {
      .settings-container { flex-direction: column; gap: var(--sp-lg); margin: var(--sp-md) auto; }
      .settings-sidebar { flex: none; width: 100%; }
      .settings-sidebar h2 { margin-bottom: var(--sp-md); font-size: var(--fs-lg); }
      /* A list of sections, then one section per screen with a way back (R-12). */
      .settings-nav { gap: 0; margin: 0 calc(-1 * var(--sp-md)); border-top: 1px solid var(--rule); }
      .settings-nav a {
        display: flex; align-items: center; justify-content: space-between; min-height: 48px;
        padding: 0 var(--sp-md); border-bottom: 1px solid var(--rule); border-radius: 0; color: var(--ink);
      }
      .settings-nav a::after { content: '›'; color: var(--muted); font-size: var(--fs-lg); }
      .settings-nav a.active { background: none; color: var(--ink); }
      .settings-container.has-section .settings-sidebar { display: none; }
      .settings-container:not(.has-section) .settings-content,
      .settings-container:not(.has-section) app-settings-skeleton { display: none; }
      .settings-back {
        display: inline-flex; align-items: center; gap: var(--sp-xs); min-height: 44px; margin-bottom: var(--sp-sm);
        color: var(--ink); font-weight: 600; text-decoration: none;
      }
      .settings-content { padding: var(--sp-lg); min-height: auto; }
      .settings-section h3 { font-size: var(--fs-base); }
      .setting-item { flex-direction: column; align-items: flex-start; gap: var(--sp-sm); padding: var(--sp-md) 0; }
      .setting-control { width: 100%; }
      .setting-control select { width: 100%; }
    }
    @media (min-width: 768px) and (max-width: 1023px) {
      .settings-container { gap: var(--sp-xl); }
      .settings-content { padding: var(--sp-lg); }
    }
  `]
})
export class SettingsPageComponent implements OnInit, OnDestroy {
  readonly SECTIONS = SETTINGS_SECTIONS;
  activeSection: SettingsSection = 'appearance';
  /** A section is in the URL (`/settings/:section`); without one, phones show the list. */
  hasSection = false;
  settings: UserSettingsResponse | null = null;
  settingsLoading = true;
  settingsLoadFailed = false;
  saveStatus = '';
  private saveTimeout: any;
  isAnonymousMode = false;

  newUsername = '';
  usernamePassword = '';
  usernameError = '';
  usernameLoading = false;

  newEmail = '';
  emailPassword = '';
  emailError = '';
  emailLoading = false;
  resendLoading = false;

  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  passwordError = '';
  passwordLoading = false;

  deleteConfirmation = '';
  deletePassword = '';
  deleteError = '';
  deleteLoading = false;

  showUsernamePassword = false;
  showEmailPassword = false;
  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;
  PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&._#\-]).{8,100}$/;

  currentUser: any = null;
  is2faSetup = false;
  qrCodeImage = '';
  totpSecret = '';
  totpCode = '';
  twoFactorError = '';

  private readonly SAVE_DEBOUNCE_MS = 300;
  private saveTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private pendingValues = new Map<string, any>();
  private inFlight = new Set<string>();
  private confirmedValues: Partial<UserSettingsResponse> = {};
  private destroyed = false;

  constructor(
    private settingsService: SettingsService,
    private authService: AuthService,
    private anonymousBrowsingService: AnonymousBrowsingService,
    private router: Router,
    private themeService: ThemeService,
    private toastService: ToastService,
    private route?: ActivatedRoute
  ) {}

  ngOnDestroy(): void {
    this.destroyed = true;
    this.saveTimers.forEach(timer => clearTimeout(timer));
    this.saveTimers.clear();
    // Do not drop the last click when the user navigates away inside the
    // debounce window: send it now and let the request finish.
    this.pendingValues.forEach((value, key) => {
      if (!this.inFlight.has(key) && value !== (this.confirmedValues as any)[key]) {
        this.sendSetting(key, value);
      }
    });
    this.pendingValues.clear();
    if (this.saveTimeout) clearTimeout(this.saveTimeout);
  }

  ngOnInit(): void {
    this.route?.paramMap.subscribe(params => {
      const section = params.get('section');
      if (!section) {
        this.hasSection = false;
        this.activeSection = 'appearance';
      } else if (SETTINGS_SECTIONS.some(s => s.key === section)) {
        this.hasSection = true;
        this.activeSection = section as SettingsSection;
      } else {
        this.router.navigate(['/settings'], { replaceUrl: true });
      }
    });
    this.authService.checkAuth().subscribe(user => {
      if (!user) {
        this.router.navigate(['/login']);
        return;
      }
      this.currentUser = user;
      this.loadSettings();
    });
  }

  loadSettings(): void {
    this.settingsLoading = true;
    this.settingsLoadFailed = false;
    this.settingsService.getSettings().subscribe({
      next: (res) => {
        this.settings = { ...res };
        this.confirmedValues = { ...res };
        this.isAnonymousMode = res.anonymousBrowsing;
        this.anonymousBrowsingService.setAnonymousMode(res.anonymousBrowsing);
        this.applySettingsToUI(res);
        this.settingsLoading = false;
      },
      error: () => {
        this.settingsLoading = false;
        this.settingsLoadFailed = true;
      }
    });
  }

  private applySettingsToUI(s: UserSettingsResponse): void {
    this.themeService.applyTheme(s.theme);
    this.themeService.applyAccent(s.accentColor);
  }

  /**
   * Coalesces bursts of changes into one PUT per key. The control has already
   * been updated optimistically by the template, so a failed request restores
   * the last value the server confirmed.
   */
  private queueSettingSave(key: string, value: any): void {
    this.pendingValues.set(key, value);
    this.scheduleFlush(key, this.SAVE_DEBOUNCE_MS);
  }

  private scheduleFlush(key: string, delay: number): void {
    const existing = this.saveTimers.get(key);
    if (existing) clearTimeout(existing);
    this.saveTimers.set(key, setTimeout(() => {
      this.saveTimers.delete(key);
      this.flushSetting(key);
    }, delay));
  }

  private flushSetting(key: string): void {
    const value = this.pendingValues.get(key);
    if (value === undefined || this.destroyed) return;
    if (this.inFlight.has(key)) {
      this.scheduleFlush(key, 100);
      return;
    }
    this.pendingValues.delete(key);
    if (value === (this.confirmedValues as any)[key]) return;
    this.sendSetting(key, value);
  }

  private sendSetting(key: string, value: any): void {
    this.inFlight.add(key);
    const payload = { [key]: value } as UpdateSettingsRequest;
    this.settingsService.updateSettings(payload).subscribe({
      next: () => {
        this.inFlight.delete(key);
        (this.confirmedValues as any)[key] = value;
        if (this.destroyed) return;
        this.showSavedStatus();
      },
      error: () => {
        this.inFlight.delete(key);
        this.pendingValues.delete(key);
        if (this.destroyed) return;
        this.revertSetting(key);
        this.toastService.showError('Could not save that change. Try again.');
      }
    });
  }

  private revertSetting(key: string): void {
    if (!this.settings) return;
    const previous = (this.confirmedValues as any)[key];
    (this.settings as any)[key] = previous;
    if (key === 'theme') {
      this.themeService.applyTheme(previous);
    } else if (key === 'accentColor') {
      this.previewAccentColor(previous);
    } else if (key === 'anonymousBrowsing') {
      this.isAnonymousMode = previous;
      this.anonymousBrowsingService.setAnonymousMode(previous);
    }
  }

  onAccentInput(color: string): void {
    if (!color || !this.settings) return;
    this.settings.accentColor = color;
    this.previewAccentColor(color);
    this.queueSettingSave('accentColor', color);
  }

  previewAccentColor(color: string): void {
    this.themeService.applyAccent(color);
  }

  resetAccentColor(): void {
    this.onAccentInput(DEFAULT_ACCENT);
  }

  get hasCustomAccent(): boolean {
    return isCustomAccent(this.settings?.accentColor);
  }

  /** The colour actually in effect, so the picker never shows the unused legacy default. */
  get accentPickerValue(): string {
    return this.hasCustomAccent ? this.settings!.accentColor : this.cssColor('--signal');
  }

  /** Contrast of a custom accent against the current page background (AA needs 4.5). */
  get accentContrast(): number | null {
    if (!this.hasCustomAccent) return null;
    return contrastRatio(this.settings!.accentColor, this.cssColor('--paper'));
  }

  private cssColor(token: string): string {
    return getComputedStyle(document.body).getPropertyValue(token).trim();
  }

  onToggleChange(key: string, value: boolean): void {
    this.queueSettingSave(key, value);
  }

  onThemeChange(): void {
    if (!this.settings) return;
    this.themeService.applyTheme(this.settings.theme);
    this.queueSettingSave('theme', this.settings.theme);
  }

  showSavedStatus(): void {
    this.showStatus('Settings saved.');
  }

  private showStatus(message: string): void {
    this.saveStatus = message;
    if (this.saveTimeout) clearTimeout(this.saveTimeout);
    this.saveTimeout = setTimeout(() => {
      this.saveStatus = '';
    }, 3000);
  }

  toggleAnonymousMode(enabled: boolean): void {
    if (!this.settings) return;
    this.settings.anonymousBrowsing = enabled;
    this.isAnonymousMode = enabled;
    this.anonymousBrowsingService.setAnonymousMode(enabled);
    this.queueSettingSave('anonymousBrowsing', enabled);
  }

  canChangePassword(): boolean {
    return this.currentPassword.length > 0 &&
           this.PASSWORD_PATTERN.test(this.newPassword) &&
           this.newPassword === this.confirmPassword;
  }

  changePassword(): void {
    if (this.newPassword !== this.confirmPassword) {
      this.passwordError = 'Passwords do not match.';
      return;
    }
    if (!this.canChangePassword()) return;

    this.passwordLoading = true;
    this.passwordError = '';
    this.authService.changePassword(this.currentPassword, this.newPassword).subscribe({
      next: () => {
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
        this.passwordError = '';
        this.passwordLoading = false;
        this.toastService.showSuccess('Password changed.');
      },
      error: (err) => {
        if (err.status === 401 || err.status === 403) {
          this.passwordError = 'Current password is incorrect.';
        } else if (err.status === 400) {
          this.passwordError = err?.error?.message ?? 'New password does not meet requirements.';
        } else {
          this.passwordError = 'Could not update password. Please try again.';
        }
        this.passwordLoading = false;
      }
    });
  }

  changeUsername(): void {
    if (!this.newUsername || this.newUsername.length < 3 || !this.usernamePassword) return;

    this.usernameLoading = true;
    this.usernameError = '';
    this.authService.changeUsername(this.usernamePassword, this.newUsername).subscribe({
      next: () => {
        if (this.currentUser) this.currentUser.username = this.newUsername;
        this.newUsername = '';
        this.usernamePassword = '';
        this.usernameLoading = false;
        this.toastService.showSuccess('Username updated.');
      },
      error: (err) => {
        if (err.status === 401 || err.status === 403) {
          this.usernameError = 'Current password is incorrect.';
        } else if (err.status === 400) {
          this.usernameError = err?.error?.message ?? 'Username is invalid or taken.';
        } else {
          this.usernameError = 'Could not update username. Please try again.';
        }
        this.usernameLoading = false;
      }
    });
  }

  changeEmail(): void {
    if (!this.newEmail || !this.emailPassword) return;

    this.emailLoading = true;
    this.emailError = '';
    this.authService.changeEmail(this.emailPassword, this.newEmail).subscribe({
      next: () => {
        const pendingEmail = this.newEmail;
        this.newEmail = '';
        this.emailPassword = '';
        this.emailLoading = false;
        this.toastService.showSuccess(`Verification link sent to ${pendingEmail}. Your current email stays active until you confirm.`);
      },
      error: (err) => {
        if (err.status === 401 || err.status === 403) {
          this.emailError = 'Current password is incorrect.';
        } else if (err.status === 400) {
          this.emailError = err?.error?.message ?? 'Email is invalid or already registered.';
        } else {
          this.emailError = 'Could not update email. Please try again.';
        }
        this.emailLoading = false;
      }
    });
  }

  resendVerificationEmail(): void {
    this.resendLoading = true;
    this.authService.resendVerification().subscribe({
      next: () => {
        this.resendLoading = false;
        this.toastService.showSuccess('Verification link sent to your email.');
      },
      error: (err) => {
        this.resendLoading = false;
        this.toastService.showError(err?.error?.message || 'Could not send verification link.');
      }
    });
  }

  logout(): void {
    this.authService.logout();
  }

  logoutEverywhere(): void {
    this.authService.logoutEverywhere();
  }

  canDeleteAccount(): boolean {
    const username = this.currentUser?.username;
    return !!username
      && this.deleteConfirmation === username
      && this.deletePassword.length > 0
      && !this.deleteLoading;
  }

  deleteAccount(): void {
    if (!this.canDeleteAccount()) return;

    this.deleteLoading = true;
    this.deleteError = '';
    this.authService.deleteAccount(this.deletePassword).subscribe({
      next: () => {
        this.deleteLoading = false;
        this.deletePassword = '';
        this.deleteConfirmation = '';
        this.toastService.showSuccess('Your account has been deleted.');
        this.authService.logout();
      },
      error: (err) => {
        this.deleteLoading = false;
        this.deleteError = err?.status === 401
          ? 'Current password is incorrect.'
          : (err?.error?.message || 'Could not delete your account. Please try again.');
      }
    });
  }

  start2faSetup(): void {
    this.twoFactorError = '';
    this.authService.generate2fa().subscribe({
      next: (res) => {
        this.qrCodeImage = res.qrCodeImage;
        this.totpSecret = res.secret;
        this.is2faSetup = true;
      },
      error: () => this.twoFactorError = 'Could not generate 2FA secret.'
    });
  }

  enable2fa(): void {
    this.twoFactorError = '';
    this.authService.enable2fa(this.totpCode, this.totpSecret).subscribe({
      next: () => {
        if (this.currentUser) this.currentUser.isTotpEnabled = true;
        this.is2faSetup = false;
        this.totpCode = '';
        this.showStatus('2FA enabled successfully.');
      },
      error: () => this.twoFactorError = 'Invalid code. Please try again.'
    });
  }

  disable2fa(): void {
    this.twoFactorError = '';
    this.authService.disable2fa(this.totpCode).subscribe({
      next: () => {
        if (this.currentUser) this.currentUser.isTotpEnabled = false;
        this.totpCode = '';
        this.showStatus('2FA disabled successfully.');
      },
      error: () => this.twoFactorError = 'Invalid code. Please try again.'
    });
  }
}
