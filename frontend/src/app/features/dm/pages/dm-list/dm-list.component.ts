import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DmService, ConversationResponse } from '../../../../core/dm.service';
import { UserService } from '../../../../core/user.service';
import { AuthService } from '../../../../core/auth.service';
import { CommentSkeletonComponent } from '../../../../shared/components/comment-skeleton.component';

@Component({
    selector: 'app-dm-list',
    imports: [CommonModule, RouterLink, FormsModule, CommentSkeletonComponent],
    template: `
    <div class="dm-page">
      <div class="dm-top">
        <div class="dm-header">
          <h1>Messages</h1>
        </div>

        <div class="new-conversation">
          <input
            [(ngModel)]="searchUsername"
            placeholder="Search user by username..."
            (keyup.enter)="startConversation()"
            />
          <button (click)="startConversation()" [disabled]="!searchUsername.trim()">Chat</button>
        </div>
      </div>

      @if (loading) {
        <app-comment-skeleton [count]="5"></app-comment-skeleton>
      }
      @if (!loading && conversations.length === 0) {
        <div class="empty">
          No conversations yet. Search for a user to start chatting.
        </div>
      }

      @if (!loading) {
        <div class="conversation-list">
          @for (c of conversations; track c) {
            <a
              [routerLink]="['/dm', c.id]"
              class="conversation-card"
              >
              <div class="conversation-avatar">
                {{ (c.otherParticipantDisplayName || c.otherParticipantUsername || '?').charAt(0).toUpperCase() }}
              </div>
              <div class="conversation-info">
                <div class="conversation-name-row">
                  <div class="conversation-name">
                    {{ c.otherParticipantDisplayName || c.otherParticipantUsername }}
                  </div>
                  @if (c.unreadCount > 0) {
                    <span class="unread-badge">{{ c.unreadCount }}</span>
                  }
                </div>
                @if (c.lastMessage) {
                  <div class="conversation-preview">
                    {{ c.lastMessage }}
                  </div>
                }
                @if (c.lastMessageAt) {
                  <div class="conversation-time">
                    {{ c.lastMessageAt | date:'MMM d, h:mm a' }}
                  </div>
                }
              </div>
            </a>
          }
        </div>
      }
      <button class="fab" (click)="startConversation()" title="New conversation">+</button>
    </div>
    `,
    styles: [`
    .dm-page {
      max-width: var(--container-feed);
      margin: 0 auto;
      padding: var(--sp-lg) var(--sp-md);
    }
    .dm-header h1 {
      margin: 0 0 var(--sp-md);
      font-size: var(--fs-xl);
      color: var(--ink);
    }
    .new-conversation {
      display: flex;
      gap: var(--sp-sm);
      margin-bottom: var(--sp-lg);
    }
    .new-conversation input {
      flex: 1;
      padding: var(--sp-sm) var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      font-size: var(--fs-base);
    }
    .new-conversation input:focus {
      border-color: var(--signal);
    }
    .new-conversation button {
      padding: var(--sp-sm) var(--sp-md);
      background: var(--signal);
      color: var(--on-signal);
      border: none;
      border-radius: var(--r-soft);
      font-weight: 600;
      cursor: pointer;
    }
    .new-conversation button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .loading, .empty {
      text-align: center;
      color: var(--muted);
      padding: var(--sp-xl) 0;
    }
    .conversation-list {
      display: flex;
      flex-direction: column;
      gap: var(--sp-sm);
    }
    .conversation-card {
      display: flex;
      align-items: center;
      gap: var(--sp-md);
      padding: var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      text-decoration: none;
      color: inherit;
      transition: background 0.1s;
    }
    .conversation-card:hover {
      background: var(--surface);
    }

    .fab { display: none; }

    @media (max-width: 767px) {
      .dm-page { padding: 0; }
      /* One sticky block, held below the fixed header rather than sliding under it (R-05). */
      .dm-top { position: sticky; top: calc(var(--header-height) + var(--safe-top)); z-index: 10; background: var(--paper); }
      .dm-header { padding: var(--sp-md) var(--sp-md) 0; }
      .dm-header h1 { font-size: var(--fs-lg); margin-bottom: var(--sp-md); }
      .new-conversation { padding: 0 var(--sp-md) var(--sp-md); margin: 0; flex-direction: row; }
      .new-conversation input { height: 44px; }
      .new-conversation button { display: none; }

      .conversation-list { gap: 0; }
      .conversation-card { padding: var(--sp-md); border: none; border-radius: var(--r-flat); border-bottom: 1px solid var(--rule); gap: var(--sp-md); }
      .conversation-card:hover { background: var(--hover); }
      .conversation-info { display: grid; grid-template-columns: 1fr auto; grid-template-rows: auto auto; gap: var(--sp-xs) var(--sp-sm); }
      .conversation-name { grid-row: 1; grid-column: 1; }
      .conversation-time { grid-row: 1; grid-column: 2; text-align: right; margin-top: 0; }
      .conversation-preview { grid-row: 2; grid-column: 1 / -1; white-space: normal; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }

      .fab { display: flex; position: fixed; bottom: calc(var(--tabbar-height) + var(--safe-bottom) + var(--sp-md)); right: var(--sp-md); z-index: 100; width: 56px; height: 56px; border-radius: var(--r-round); background: var(--signal); color: var(--on-signal); border: none; font-size: var(--fs-2xl); font-weight: 300; align-items: center; justify-content: center; cursor: pointer; }
    }
    .conversation-avatar {
      width: 44px;
      height: 44px;
      border-radius: var(--r-round);
      background: var(--signal);
      color: var(--on-signal);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: var(--fs-lg);
      flex-shrink: 0;
    }
    .conversation-info {
      flex: 1;
      min-width: 0;
    }
    .conversation-name-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
    }
    .conversation-name {
      font-weight: 600;
      color: var(--ink);
      font-size: var(--fs-base);
    }
    .conversation-preview {
      color: var(--muted);
      font-size: var(--fs-sm);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .conversation-time {
      color: var(--muted);
      font-size: var(--fs-xs);
      margin-top: var(--sp-xs);
    }
    .unread-badge {
      background: var(--signal);
      color: var(--on-signal);
      font-size: var(--fs-xs);
      font-weight: 700;
      padding: var(--sp-xs) var(--sp-sm);
      border-radius: var(--r-round);
      min-width: 16px;
      text-align: center;
      line-height: 1.2;
      flex-shrink: 0;
      margin-left: var(--sp-sm);
    }
  `]
})
export class DmListComponent implements OnInit {
  conversations: ConversationResponse[] = [];
  searchUsername = '';
  loading = false;
  error = '';

  constructor(
    private dmService: DmService,
    private userService: UserService,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadConversations();
  }

  loadConversations(): void {
    this.loading = true;
    this.dmService.getConversations().subscribe({
      next: (list) => {
        this.conversations = list;
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  startConversation(): void {
    if (!this.searchUsername.trim()) return;
    this.userService.getUserByUsername(this.searchUsername.trim()).subscribe({
      next: (user) => {
        this.dmService.createConversation({ participantIds: [(user as any).id] }).subscribe({
          next: (conv) => this.router.navigate(['/dm', conv.id]),
          error: (err) => this.error = 'Could not create conversation.'
        });
      },
      error: () => this.error = 'User not found'
    });
  }
}
