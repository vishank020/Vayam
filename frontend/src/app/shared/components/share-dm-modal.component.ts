import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';

import { DmService, ConversationResponse } from '../../core/dm.service';
import { ToastService } from '../../core/toast.service';
import { ShareService } from '../../core/share.service';
import { OverlayDirective } from '../directives/overlay.directive';

@Component({
    selector: 'app-share-dm-modal',
    imports: [OverlayDirective],
    template: `
    <div class="modal-overlay" appOverlay (appOverlayClose)="onClose()" (click)="onClose()">
      <div class="modal-content" role="dialog" aria-modal="true" aria-labelledby="share-title" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <h3 id="share-title">Share post</h3>
          <button class="btn-close" (click)="onClose()" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        <div class="modal-body">
          @if (canShareNatively) {
            <button class="action-btn copy-btn" (click)="shareNatively()">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>
              <span>Share to an app</span>
            </button>
          }
          <button class="action-btn" [class.copy-btn]="!canShareNatively" [class.secondary-btn]="canShareNatively" (click)="copyLink()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            <span>Copy link</span>
          </button>

          <div class="divider-text">Send in a message</div>

          @if (loading) {
            <div class="loading-state">Loading chats…</div>
          }
          @if (!loading && conversations.length === 0) {
            <div class="empty-state">No active chats found.</div>
          }

          @if (!loading && conversations.length > 0) {
            <div class="chats-list">
              @for (c of conversations; track c) {
                <div class="chat-row">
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
              }
            </div>
          }
        </div>
      </div>
    </div>
    `,
    styles: [`
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: var(--scrim);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 2000;
      padding: var(--sp-md);
    }
    .modal-content {
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      width: 100%;
      max-width: 440px;
      box-shadow: var(--shadow-overlay);
      display: flex;
      flex-direction: column;
      max-height: 80dvh;
      overflow: hidden;
    }
    /* Phones: a full-screen sheet with the close button in its header (R-11). */
    @media (max-width: 767px) {
      .modal-overlay { padding: 0; align-items: stretch; }
      .modal-content {
        max-width: none; max-height: none; height: 100%;
        border: none; border-radius: 0;
        padding-top: var(--safe-top); padding-bottom: var(--safe-bottom);
      }
      .btn-close { width: 44px; height: 44px; }
    }
    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--sp-md) var(--sp-lg);
      border-bottom: 1px solid var(--rule);
    }
    .modal-header h3 {
      margin: 0;
      font-size: var(--fs-lg);
      font-weight: 800;
      color: var(--ink);
    }
    .btn-close {
      background: none;
      border: none;
      color: var(--muted);
      cursor: pointer;
      padding: var(--sp-xs);
      border-radius: var(--r-round);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .btn-close:hover {
      background: var(--hover);
      color: var(--ink);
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
      transition: background-color 0.15s, color 0.15s, border-color 0.15s, opacity 0.15s;
    }
    .copy-btn {
      background: var(--ink);
      color: var(--paper);
      border: 1px solid var(--ink);
    }
    .copy-btn:hover {
      opacity: 0.9;
    }
    .secondary-btn {
      background: transparent;
      color: var(--ink);
      border: 1px solid var(--rule);
    }
    .secondary-btn:hover {
      background: var(--hover);
    }
    .divider-text {
      text-align: center;
      font-size: var(--fs-label);
      color: var(--muted);
      font-weight: 600;
      margin: var(--sp-sm) 0;
    }
    .loading-state, .empty-state {
      text-align: center;
      color: var(--muted);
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
      background: var(--hover);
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
      background: var(--signal);
      color: var(--on-signal);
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
      color: var(--ink);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .send-btn {
      padding: var(--sp-sm) var(--sp-md);
      border-radius: var(--r-round);
      font-size: var(--fs-sm);
      font-weight: 700;
      background: var(--signal);
      color: var(--on-signal);
      border: none;
      cursor: pointer;
    }
    .send-btn:disabled {
      background: var(--rule);
      color: var(--muted);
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
    private toastService: ToastService,
    private shareService: ShareService
  ) {}

  get canShareNatively(): boolean {
    return this.shareService.canShareNatively;
  }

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

  shareNatively(): void {
    this.shareService.share(this.postTitle, this.shareService.postUrl(this.postId)).then(() => this.onClose());
  }

  copyLink(): void {
    this.shareService.copyLink(this.shareService.postUrl(this.postId)).then(() => this.onClose());
  }

  shareToConversation(c: ConversationResponse): void {
    const url = this.shareService.postUrl(this.postId);
    const messageBody = `Check out this post: "${this.postTitle}"\n${url}`;
    this.sharingIds.add(c.id);

    this.dmService.sendMessage(c.id, messageBody).subscribe({
      next: () => {
        this.toastService.showSuccess(`Sent to ${c.otherParticipantDisplayName || c.otherParticipantUsername}.`);
      },
      error: () => {
        this.sharingIds.delete(c.id);
        this.toastService.showError('Could not send the message.');
      }
    });
  }
}
