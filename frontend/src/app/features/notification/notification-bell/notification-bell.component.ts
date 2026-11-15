import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationStart, RouterLink, Router } from '@angular/router';
import { NotificationService, NotificationResponse } from '../../../core/notification.service';
import { WebSocketService } from '../../../core/websocket.service';
import { Subscription } from 'rxjs';
import { CommentSkeletonComponent } from '../../../shared/components/comment-skeleton.component';
import { OverlayDirective } from '../../../shared/directives/overlay.directive';

@Component({
    selector: 'app-notification-bell',
    imports: [CommonModule, RouterLink, CommentSkeletonComponent, OverlayDirective],
    template: `
    <div class="notification-wrapper">
      <button class="bell-button" (click)="toggleDropdown()" aria-haspopup="dialog" [attr.aria-expanded]="open" [attr.aria-label]="'Notifications' + (unreadCount > 0 ? ', ' + unreadCount + ' unread' : '')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        @if (unreadCount > 0) {
          <span class="badge">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
        }
      </button>

      @if (open) {
        <div class="dropdown" appOverlay (appOverlayClose)="close()" role="dialog" aria-label="Notifications">
          <div class="dropdown-header">
            <h4>Notifications</h4>
            @if (unreadCount > 0) {
              <button class="btn-mark-read" (click)="markAllRead()">Mark all read</button>
            }
          </div>
          <div class="notifications-list">
            @if (loading) {
              <app-comment-skeleton [count]="5"></app-comment-skeleton>
            }
            @if (!loading && notifications.length === 0) {
              <div class="empty">No notifications yet</div>
            }
            @for (n of notifications; track n) {
              <div
                class="notification-item"
                [class.unread]="!n.isRead"
                (click)="clickNotification(n)"
                >
                @if (n.actorUsername) {
                  <a class="notification-avatar" [routerLink]="['/u', n.actorUsername]" (click)="$event.stopPropagation(); close()">
                    @if (n.actorAvatarUrl) {
                      <div class="img-wrapper notif-avatar-wrapper">
                        @if (!isImageLoaded(n.actorAvatarUrl)) {
                          <div class="skeleton skeleton-overlay"></div>
                        }
                        <img [src]="n.actorAvatarUrl" (load)="onImageLoaded(n.actorAvatarUrl)" class="notif-avatar-img" alt="avatar" />
                      </div>
                    }
                    @if (!n.actorAvatarUrl) {
                      <div class="notif-avatar-initials">
                        {{ n.actorUsername[0] | uppercase }}
                      </div>
                    }
                  </a>
                } @else {
                  <span class="notification-avatar" aria-hidden="true"><span class="notif-avatar-initials">?</span></span>
                }
                <!-- An anonymous comment notifies with no actor (H-01a, SEC-03): no profile to link to. -->
                <div class="item-content">
                  <div class="item-type">{{ typeLabel(n.type) }}</div>
                  <p class="item-message">{{ n.message }}</p>
                  <span class="item-time">{{ n.createdAt | date:'short' }}</span>
                </div>
                @if (!n.isRead) {
                  <button class="btn-mark-single-read" (click)="markSingleAsRead(n, $event)" title="Mark as read">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M20 6L9 17l-5-5"/>
                    </svg>
                  </button>
                }
              </div>
            }
          </div>
        </div>
      }

      @if (open) {
        <div class="backdrop" (click)="close()"></div>
      }
    </div>
    `,
    styles: [`
    .notification-wrapper {
      position: relative;
    }
    .bell-button {
      position: relative;
      background: none;
      border: none;
      cursor: pointer;
      color: var(--muted);
      padding: var(--sp-xs);
      border-radius: var(--r-soft);
      display: flex;
      align-items: center;
    }
    .bell-button:hover {
      background: var(--hover);
    }
    .badge {
      position: absolute;
      top: -2px;
      right: -4px;
      background: var(--signal);
      color: var(--on-signal);
      font-size: var(--fs-xs);
      font-weight: 700;
      padding: var(--sp-xs);
      border-radius: var(--r-soft);
      min-width: 16px;
      text-align: center;
      line-height: 1.2;
    }
    .dropdown {
      position: absolute;
      top: 100%;
      right: 0;
      width: min(340px, calc(100vw - 1rem));
      max-height: 420px;
      background: var(--paper);
      border-radius: var(--r-soft);
      box-shadow: var(--shadow-overlay);
      z-index: 1000;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .dropdown-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--sp-md);
      border-bottom: 1px solid var(--rule);
    }
    .dropdown-header h4 {
      margin: 0;
      font-size: var(--fs-base);
      color: var(--ink);
    }
    .btn-mark-read {
      background: none;
      border: none;
      color: var(--signal);
      font-size: var(--fs-sm);
      cursor: pointer;
      font-weight: 500;
    }
    .btn-mark-read:hover {
      text-decoration: underline;
    }
    .notifications-list {
      overflow-y: auto;
      max-height: 360px;
    }
    .loading, .empty {
      padding: var(--sp-lg);
      text-align: center;
      color: var(--muted);
      font-size: var(--fs-sm);
    }
    .notification-item {
      padding: var(--sp-sm) var(--sp-md);
      cursor: pointer;
      border-bottom: 1px solid var(--rule);
      transition: background 0.15s;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .notification-item:hover {
      background: var(--hover);
    }
    .notification-item.unread {
      background: var(--surface);
      color: var(--ink);
    }
    .notification-item.unread:hover {
      background: var(--hover);
    }
    .notification-item.unread .item-message {
      color: var(--ink);
    }
    .notification-item.unread .item-time {
      color: var(--muted);
    }
    .notification-item.unread .item-type {
      color: var(--signal);
    }
    .notification-avatar {
      margin-right: var(--sp-md);
      flex-shrink: 0;
      text-decoration: none;
    }
    .notif-avatar-img, .notif-avatar-initials {
      width: 36px;
      height: 36px;
      border-radius: var(--r-round);
      object-fit: cover;
    }
    .notif-avatar-wrapper {
      width: 36px;
      height: 36px;
      border-radius: var(--r-round);
    }
    .notif-avatar-initials {
      background: var(--ink);
      color: var(--paper);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: var(--fs-base);
      font-weight: 700;
    }
    .item-content {
      flex: 1;
      padding-right: var(--sp-sm);
    }
    .item-type {
      font-size: var(--fs-label);
      font-weight: 600;
      color: var(--signal);
    }
    .item-message {
      margin: var(--sp-xs) 0;
      font-size: var(--fs-sm);
      color: var(--ink);
      line-height: 1.3;
    }
    .item-time {
      font-size: var(--fs-xs);
      color: var(--muted);
    }
    .btn-mark-single-read {
      background: none;
      border: none;
      color: var(--signal);
      cursor: pointer;
      padding: var(--sp-sm);
      border-radius: var(--r-round);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.2s, color 0.2s;
    }
    .btn-mark-single-read:hover {
      background: var(--signal-wash);
      color: var(--signal-strong);
    }
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 999;
    }
    /* Phones: the bell is not at the screen edge, so an anchored panel ran off the left.
       It becomes a full-width sheet under the header, above the tab bar (R-11). */
    @media (max-width: 767px) {
      .dropdown {
        position: fixed;
        top: calc(var(--header-height) + var(--safe-top));
        left: 0;
        right: 0;
        width: auto;
        max-height: calc(var(--shell-height) - var(--tabbar-height) - var(--safe-bottom));
        border-radius: 0;
        z-index: 1201;
      }
      .backdrop { background: var(--scrim); z-index: 1200; }
    }
  `]
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  open = false;
  notifications: NotificationResponse[] = [];
  unreadCount = 0;
  loading = false;
  loadedImages = new Set<string>();

  onImageLoaded(url: string): void {
    this.loadedImages.add(url);
  }

  isImageLoaded(url: string): boolean {
    return this.loadedImages.has(url);
  }
  private sub = new Subscription();

  constructor(
    private notificationService: NotificationService,
    private wsService: WebSocketService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.wsService.connect();
    this.notificationService.getUnreadCount().subscribe();
    this.sub.add(this.notificationService.unreadCount$.subscribe(c => this.unreadCount = c));
    // The tab bar stays usable under the phone sheet; leaving the page closes the panel.
    this.sub.add(this.router.events.subscribe(e => {
      if (e instanceof NavigationStart && this.open) this.close();
    }));

    this.sub.add(this.wsService.subscribeToNotifications().subscribe({
      next: (notification: NotificationResponse) => {
        this.notifications = [notification, ...this.notifications];
        this.notificationService.addUnread();
      }
    }));
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  toggleDropdown(): void {
    if (this.open) {
      this.close();
    } else {
      this.open = true;
      this.loadNotifications();
    }
  }

  close(): void {
    this.open = false;
  }

  loadNotifications(): void {
    this.loading = true;
    this.notificationService.getNotifications().subscribe({
      next: (res) => {
        this.notifications = res.content;
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  clickNotification(n: NotificationResponse): void {
    if (!n.isRead) {
      this.notificationService.markAsRead(n.id).subscribe({
        next: () => {
          n.isRead = true;
          this.unreadCount = Math.max(0, this.unreadCount - 1);
        }
      });
    }

    if (n.referenceType === 'post' && n.referenceId) {
      this.open = false;
      this.router.navigate(['/posts', n.referenceId]);
    } else if (n.referenceType === 'question' && n.referenceId) {
      this.open = false;
      this.router.navigate(['/questions', n.referenceId]);
    } else if (n.referenceType === 'user' && n.actorUsername) {
      this.open = false;
      this.router.navigate(['/u', n.actorUsername]);
    }
  }

  markAllRead(): void {
    this.notificationService.markAllAsRead().subscribe({
      next: () => {
        this.notifications.forEach(n => n.isRead = true);
        this.unreadCount = 0;
      }
    });
  }

  markSingleAsRead(n: NotificationResponse, event: Event): void {
    event.stopPropagation();
    this.notificationService.markAsRead(n.id).subscribe({
      next: () => {
        n.isRead = true;
        this.unreadCount = Math.max(0, this.unreadCount - 1);
      }
    });
  }

  typeLabel(type: string): string {
    switch (type) {
      case 'FOLLOW': return 'New Follower';
      case 'COMMENT': return 'New Comment';
      case 'LIKE': return 'Like';
      case 'MENTION': return 'Mention';
      case 'ANSWER': return 'New Answer';
      case 'ANSWER_ACCEPT': return 'Answer Accepted';
      default: return type;
    }
  }
}
