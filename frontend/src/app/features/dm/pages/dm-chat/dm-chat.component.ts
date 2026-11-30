import { Component, OnInit, OnDestroy, ViewChild, ElementRef, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription, fromEvent } from 'rxjs';
import { DmService, MessageResponse } from '../../../../core/dm.service';
import { AuthService } from '../../../../core/auth.service';
import { WebSocketService } from '../../../../core/websocket.service';
import { SeoService } from '../../../../core/seo.service';

@Component({
    selector: 'app-dm-chat',
    imports: [CommonModule, RouterLink, FormsModule],
    template: `
    <div class="chat-page">
      <a routerLink="/dm" class="back-link">&larr; Back to messages</a>

      @if (loading) {
        <div class="chat-skeleton">
          <div class="skeleton skeleton-text-sm chat-skeleton-title"></div>
          <div class="skeleton chat-bubble chat-bubble--start chat-bubble--w60"></div>
          <div class="skeleton chat-bubble chat-bubble--end chat-bubble--w45"></div>
          <div class="skeleton chat-bubble chat-bubble--start chat-bubble--w70"></div>
          <div class="skeleton chat-bubble chat-bubble--end chat-bubble--w50"></div>
          <div class="skeleton chat-bubble chat-bubble--start chat-bubble--w55"></div>
        </div>
      }

      @if (!loading) {
        <div class="message-list" #messageList role="log" aria-label="Messages" tabindex="0">
          @for (msg of messages; track msg.id) {
            <div
              class="message-wrapper"
              [ngClass]="{'own': msg.senderId === currentUserId}"
              >
              <div class="message" [ngClass]="{'own-bubble': msg.senderId === currentUserId}">
                <!-- Edit Mode -->
                @if (editingMessageId === msg.id) {
                  <div class="edit-mode">
                    <input [(ngModel)]="editingText" (keyup.enter)="saveEdit(msg)" class="edit-input" />
                    <div class="edit-actions">
                      <button (click)="saveEdit(msg)">Save</button>
                      <button (click)="cancelEdit()">Cancel</button>
                    </div>
                  </div>
                }
                <!-- Normal Mode -->
                @if (editingMessageId !== msg.id) {
                  <div>
                    <div class="message-body">
                      {{ msg.body }}
                      @if (msg.isEdited && !msg.isDeleted) {
                        <span class="edited-label">(edited)</span>
                      }
                    </div>
                    <div class="message-time">
                      <span>{{ msg.sentAt | date:'h:mm a' }}</span>
                      @if (msg.senderId === currentUserId && msg.readAt) {
                        <span class="read-indicator"> ✓✓</span>
                      }
                    </div>
                  </div>
                }
                <!-- Hover menu for own messages -->
                @if (msg.senderId === currentUserId && !msg.isDeleted && editingMessageId !== msg.id) {
                  <div class="hover-menu">
                    <button class="menu-btn" (click)="startEdit(msg)" title="Edit">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button class="menu-btn danger" (click)="deleteMsg(msg)" title="Delete for everyone">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                  </div>
                }
              </div>
            </div>
          }
          @if (messages.length === 0) {
            <div class="empty">
              No messages yet. Send the first one below.
            </div>
          }
        </div>
      }

      <div class="message-form">
        <input
          [(ngModel)]="newMessage"
          aria-label="Message"
          placeholder="Type a message..."
          (keyup.enter)="send()"
          [disabled]="sending"
          />
        <button class="send-btn" (click)="send()" [disabled]="!newMessage.trim() || sending" aria-label="Send message">
          <span class="send-text">{{ sending ? '...' : 'Send' }}</span>
          <svg class="send-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
        </button>
      </div>
    </div>
    `,
    styles: [`
    .chat-page {
      max-width: var(--container-feed);
      margin: 0 auto;
      padding: var(--sp-lg) var(--sp-md);
      display: flex;
      flex-direction: column;
      /* The route is flush and has no tab bar (W5-08): the thread scrolls, the page does not. */
      height: var(--shell-height);
      box-sizing: border-box;
    }
    .back-link {
      color: var(--signal);
      text-decoration: none;
      font-size: var(--fs-sm);
      font-weight: 500;
      margin-bottom: var(--sp-md);
    }
    .back-link:hover { text-decoration: underline; }
    .loading, .empty {
      text-align: center;
      color: var(--muted);
      padding: var(--sp-xl) 0;
    }
    .chat-skeleton {
      display: flex;
      flex-direction: column;
      gap: var(--sp-sm);
      padding: var(--sp-sm) 0;
    }
    .chat-bubble {
      height: 48px;
      border-radius: var(--r-soft);
    }
    .chat-skeleton-title {
      width: 140px;
      margin-bottom: var(--sp-md);
    }
    .chat-bubble--start { align-self: flex-start; }
    .chat-bubble--end { align-self: flex-end; }
    .chat-bubble--w60 { width: 60%; }
    .chat-bubble--w45 { width: 45%; }
    .chat-bubble--w70 { width: 70%; }
    .chat-bubble--w50 { width: 50%; }
    .chat-bubble--w55 { width: 55%; }
    .message-list {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: var(--sp-sm);
      padding: var(--sp-sm) 0;
    }
    .message-wrapper {
      display: flex;
      flex-direction: column;
      width: 100%;
    }
    .message-wrapper.own {
      align-items: flex-end;
    }
    .message {
      max-width: 75%;
      padding: var(--sp-sm) var(--sp-md);
      border-radius: var(--r-soft);
      font-size: var(--fs-base);
      line-height: 1.4;
      background: var(--surface);
      position: relative;
    }
    .message.own-bubble {
      background: var(--signal);
      color: var(--on-signal);
    }
    .message:hover .hover-menu {
      display: flex;
    }
    .hover-menu {
      display: none;
      position: absolute;
      top: -24px;
      right: 4px;
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      padding: 2px;
      gap: 2px;
      box-shadow: var(--shadow-overlay);
      z-index: 10;
    }
    .own-bubble .hover-menu {
      left: 4px;
      right: auto;
    }
    .menu-btn {
      background: none;
      border: none;
      cursor: pointer;
      padding: var(--sp-xs);
      color: var(--muted);
      border-radius: var(--r-soft);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .menu-btn:hover {
      background: var(--hover);
      color: var(--ink);
    }
    .menu-btn.danger:hover {
      color: var(--danger);
    }
    .edited-label {
      font-size: var(--fs-xs);
      color: var(--muted);
      margin-left: var(--sp-xs);
    }
    .edit-mode {
      display: flex;
      flex-direction: column;
      gap: var(--sp-xs);
      min-width: 150px;
    }
    .edit-input {
      padding: var(--sp-xs) var(--sp-sm);
      border-radius: var(--r-soft);
      border: 1px solid var(--rule);
      font-size: var(--fs-base);
      width: 100%;
      box-sizing: border-box;
      background: var(--paper);
      color: var(--ink);
    }
    .edit-actions {
      display: flex;
      gap: var(--sp-xs);
      justify-content: flex-end;
    }
    .edit-actions button {
      padding: 2px var(--sp-sm);
      font-size: var(--fs-xs);
      cursor: pointer;
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      background: var(--paper);
      color: var(--ink);
    }
    .edit-actions button:first-child {
      background: var(--signal);
      color: var(--on-signal);
      border-color: var(--signal);
    }
    .message-body { word-wrap: break-word; }
    /* Solid tokens, not opacity: 0.7 on the signal bubble fell under 4.5:1 (H-02). */
    .message-time {
      font-size: var(--fs-xs);
      color: var(--muted);
      margin-top: var(--sp-xs);
      text-align: right;
    }
    .own-bubble .message-time,
    .own-bubble .edited-label { color: var(--on-signal); }
    .read-indicator { color: var(--on-signal); opacity: 1; }
    .message-form {
      display: flex;
      gap: var(--sp-sm);
      padding-top: var(--sp-md);
      border-top: 1px solid var(--rule);
    }
    .message-form input {
      flex: 1;
      padding: var(--sp-sm) var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-round);
      /* 16px: iOS zooms the page into any smaller field on focus (R-05) */
      font-size: var(--fs-base);
    }
    .message-form input:focus {
      border-color: var(--signal);
    }
    .message-form button {
      padding: var(--sp-sm) var(--sp-lg);
      background: var(--signal);
      color: var(--on-signal);
      border: none;
      border-radius: var(--r-round);
      font-weight: 600;
      cursor: pointer;
    }
    .message-form button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .send-icon { display: none; }

    @media (max-width: 767px) {
      /* Back link, thread, composer: a column that fits the screen above the keyboard
         (interactive-widget=resizes-content) and the home indicator. */
      .chat-page { padding: 0 0 var(--safe-bottom); max-width: 100%; }
      .back-link { background: var(--paper); padding: var(--sp-md); margin: 0; border-bottom: 1px solid var(--rule); display: flex; align-items: center; gap: var(--sp-sm); width: 100%; font-size: var(--fs-base); box-sizing: border-box; }
      .message-list { padding: var(--sp-sm) var(--sp-md); }
      .message { max-width: 75%; font-size: var(--fs-sm); }
      .message-form { background: var(--paper); padding: var(--sp-sm) var(--sp-md); border-top: 1px solid var(--rule); gap: var(--sp-sm); box-sizing: border-box; }
      .message-form input { flex: 1; padding: var(--sp-sm) var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-round); font-size: var(--fs-base); font-family: inherit; background: var(--paper); color: var(--ink); box-sizing: border-box; height: 44px; }
      .message-form input:focus { border-color: var(--signal); }
      .send-btn { width: 44px; height: 44px; padding: 0; border-radius: var(--r-round); display: flex; align-items: center; justify-content: center; flex-shrink: 0; background: var(--signal); color: var(--on-signal); border: none; cursor: pointer; }
      .send-btn:disabled { opacity: 0.5; cursor: not-allowed; }
      .send-text { display: none; }
      .send-icon { display: block; }
    }
  `]
})
export class DmChatComponent implements OnInit, OnDestroy {
  conversationId: string | null = null;
  messages: MessageResponse[] = [];
  newMessage = '';
  loading = false;
  sending = false;
  currentUserId: string | null = null;

  @ViewChild('messageList') messageListRef!: ElementRef;

  private wsSubscription: Subscription | null = null;
  private focusSubscription: Subscription | null = null;

  constructor(
    private route: ActivatedRoute,
    private dmService: DmService,
    private authService: AuthService,
    private wsService: WebSocketService,
    private ngZone: NgZone,
    private seoService: SeoService
  ) {}

  ngOnInit(): void {
    this.conversationId = this.route.snapshot.paramMap.get('id');
    this.authService.checkAuth().subscribe(u => {
      if (u) this.currentUserId = u.id;
    });
    if (this.conversationId) {
      this.loadMessages();
      this.subscribeToConversation();
      this.markAsRead();
    }
    this.focusSubscription = fromEvent(window, 'focus').subscribe(() => {
      if (this.conversationId) this.markAsRead();
    });
  }

  ngOnDestroy(): void {
    if (this.wsSubscription) {
      this.wsSubscription.unsubscribe();
    }
    if (this.focusSubscription) {
      this.focusSubscription.unsubscribe();
    }
  }

  private markAsRead(): void {
    if (!this.conversationId) return;
    this.dmService.markAsRead(this.conversationId).subscribe();
  }

  private subscribeToConversation(): void {
    if (!this.conversationId) return;
    this.wsSubscription = this.wsService.subscribeToConversation(this.conversationId).subscribe({
      next: (msg: MessageResponse) => {
        if (msg.body === 'READ_RECEIPT') {
          // Other participant marked our messages as read
          this.messages.forEach(m => {
            if (m.senderId === this.currentUserId && !m.readAt) {
              m.readAt = msg.sentAt;
            }
          });
          return;
        }

        const idx = this.messages.findIndex(m => m.id === msg.id);
        if (idx !== -1) {
          // Message edited or deleted
          this.messages[idx].body = msg.body;
          this.messages[idx].isEdited = msg.isEdited;
          this.messages[idx].isDeleted = msg.isDeleted;
        } else {
          // New message
          this.messages.push(msg);
          if (msg.senderId !== this.currentUserId) {
            this.markAsRead();
          }
          setTimeout(() => this.scrollToBottom());
        }
      }
    });
  }

  loadMessages(): void {
    this.loading = true;
    this.dmService.getMessages(this.conversationId!, 0, 200).subscribe({
      next: (res) => {
        this.messages = [...res.content].reverse();
        this.loading = false;
        setTimeout(() => this.scrollToBottom());
        const other = this.messages.find(m => m.senderId !== this.currentUserId);
        this.seoService.updateMeta(
          `Chat with ${other?.senderUsername || 'User'} | Vayam`,
          'Direct message conversation on Vayam.'
        );
      },
      error: () => this.loading = false
    });
  }

  send(): void {
    if (!this.newMessage.trim() || !this.conversationId) return;
    this.sending = true;
    this.dmService.sendMessage(this.conversationId, this.newMessage).subscribe({
      next: (msg) => {
        // The WebSocket echo of our own message often arrives before this HTTP
        // response, so the message can already be in the list. Add it only once.
        if (!this.messages.some(m => m.id === msg.id)) {
          this.messages.push(msg);
        }
        this.newMessage = '';
        this.sending = false;
        setTimeout(() => this.scrollToBottom());
      },
      error: () => this.sending = false
    });
  }

  private scrollToBottom(): void {
    if (this.messageListRef) {
      this.messageListRef.nativeElement.scrollTop = this.messageListRef.nativeElement.scrollHeight;
    }
  }

  editingMessageId: string | null = null;
  editingText = '';

  startEdit(msg: MessageResponse): void {
    this.editingMessageId = msg.id;
    this.editingText = msg.body;
  }

  cancelEdit(): void {
    this.editingMessageId = null;
    this.editingText = '';
  }

  saveEdit(msg: MessageResponse): void {
    if (!this.editingText.trim() || !this.conversationId) return;
    this.dmService.editMessage(this.conversationId, msg.id, this.editingText).subscribe({
      next: (updated) => {
        msg.body = updated.body;
        msg.isEdited = true;
        this.cancelEdit();
      },
      error: () => {}
    });
  }

  deleteMsg(msg: MessageResponse): void {
    if (!confirm('Are you sure you want to delete this message for everyone?') || !this.conversationId) return;
    this.dmService.deleteMessage(this.conversationId, msg.id).subscribe({
      next: () => {
        msg.body = '[Message deleted]';
        msg.isDeleted = true;
      },
      error: () => {}
    });
  }
}
