import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DmService, ConversationResponse } from '../../core/dm.service';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-share-dm-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="modal-overlay" (click)="onClose()">
      <div class="modal-content" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <h3>Share Post</h3>
          <button class="btn-close" (click)="onClose()">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        <div class="modal-body">
          <button class="action-btn copy-btn" (click)="copyLink()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            <span>Copy Link</span>
          </button>

          <div class="divider-text">Or send to a chat</div>

          <div *ngIf="loading" class="loading-state">Loading chats...</div>
          <div *ngIf="!loading && conversations.length === 0" class="empty-state">No active chats found.</div>

          <div class="chats-list" *ngIf="!loading && conversations.length > 0">
            <div class="chat-row" *ngFor="let c of conversations">
              <div class="chat-info">
                <div class="chat-avatar">
                  {{ (c.otherParticipantDisplayName || c.otherParticipantUsername || '?').charAt(0).toUpperCase() }}
                </div>
                <div class="chat-name">{{ c.otherParticipantDisplayName || c.otherParticipantUsername }}</div>
              </div>
              <button 
                class="send-btn" 
                (click)="shareToConversation(c)" 
                [disabled]="sharingIds.has(c.id)"
              >
                {{ sharingIds.has(c.id) ? 'Sent' : 'Send' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 2000;
      padding: var(--sp-md);
    }
    .modal-content {
      background: var(--bg-elevated);
      border: 1px solid var(--border-color);
      border-radius: var(--r-soft);
      width: 100%;
      max-width: 440px;
      box-shadow: var(--shadow-overlay);
      display: flex;
      flex-direction: column;
      max-height: 80vh;
      overflow: hidden;
    }
    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--sp-md) var(--sp-lg);
      border-bottom: 1px solid var(--border-color);
    }
    .modal-header h3 {
      margin: 0;
      font-size: var(--fs-lg);
      font-weight: 800;
      color: var(--text-main);
    }
    .btn-close {
      background: none;
      border: none;
      color: var(--text-muted);
      cursor: pointer;
      padding: var(--sp-xs);
      border-radius: var(--r-round);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .btn-close:hover {
      background: var(--bg-hover);
      color: var(--text-main);
    }
    .modal-body {
      padding: var(--sp-lg);
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: var(--sp-md);
    }
    .action-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--sp-sm);
      width: 100%;
      padding: var(--sp-md);
      border-radius: var(--r-soft);
      font-weight: 700;
      font-size: var(--fs-base);
      cursor: pointer;
      box-sizing: border-box;
      transition: all 0.15s;
    }
    .copy-btn {
      background: var(--text-main);
      color: var(--bg-main);
      border: 1px solid var(--text-main);
    }
    .copy-btn:hover {
      opacity: 0.9;
    }
    .divider-text {
      text-align: center;
      font-size: var(--fs-sm);
      color: var(--text-muted);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin: var(--sp-sm) 0;
    }
    .loading-state, .empty-state {
      text-align: center;
      color: var(--text-muted);
      padding: var(--sp-lg) 0;
      font-size: var(--fs-sm);
    }
    .chats-list {
      display: flex;
      flex-direction: column;
      gap: var(--sp-sm);
    }
    .chat-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--sp-sm);
      border-radius: var(--r-soft);
      transition: background 0.1s;
    }
    .chat-row:hover {
      background: var(--bg-hover);
    }
    .chat-info {
      display: flex;
      align-items: center;
      gap: var(--sp-md);
      min-width: 0;
    }
    .chat-avatar {
      width: 36px;
      height: 36px;
      border-radius: var(--r-round);
      background: var(--accent-color);
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: var(--fs-base);
      flex-shrink: 0;
    }
    .chat-name {
      font-size: var(--fs-base);
      font-weight: 600;
      color: var(--text-main);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .send-btn {
      padding: var(--sp-sm) var(--sp-md);
      border-radius: var(--r-round);
      font-size: var(--fs-sm);
      font-weight: 700;
      background: var(--accent-color);
      color: white;
      border: none;
      cursor: pointer;
    }
    .send-btn:disabled {
      background: var(--border-color);
      color: var(--text-muted);
      cursor: not-allowed;
    }
  `]
})
export class ShareDmModalComponent implements OnInit {
  @Input() postId!: string;
  @Input() postTitle!: string;
  @Output() close = new EventEmitter<void>();

  conversations: ConversationResponse[] = [];
  loading = false;
  sharingIds = new Set<string>();

  constructor(
    private dmService: DmService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loading = true;
    this.dmService.getConversations().subscribe({
      next: (list) => {
        this.conversations = list;
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  onClose(): void {
    this.close.emit();
  }

  copyLink(): void {
    const url = `${window.location.origin}/posts/${this.postId}`;
    navigator.clipboard.writeText(url).then(() => {
      this.toastService.showSuccess('Link copied to clipboard');
      this.onClose();
    });
  }

  shareToConversation(c: ConversationResponse): void {
    const url = `${window.location.origin}/posts/${this.postId}`;
    const messageBody = `Check out this post: "${this.postTitle}"\n${url}`;
    this.sharingIds.add(c.id);
    
    this.dmService.sendMessage(c.id, messageBody).subscribe({
      next: () => {
        this.toastService.showSuccess(`Shared with ${c.otherParticipantDisplayName || c.otherParticipantUsername}`);
      },
      error: () => {
        this.sharingIds.delete(c.id);
        this.toastService.showError('Failed to send message');
      }
    });
  }
}
