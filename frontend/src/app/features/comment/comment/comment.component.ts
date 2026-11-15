import { Component, EventEmitter, Input, Output, ViewChild, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { of } from 'rxjs';
import { CommentService, CommentResponse } from '../../../core/comment.service';
import { UserService } from '../../../core/user.service';
import { GifPickerComponent } from '../gif-picker/gif-picker.component';
import { MarkdownEditorComponent } from '../../shared/markdown-editor/markdown-editor.component';
import { ToastService } from '../../../core/toast.service';
import { marked } from 'marked';
import { timeAgo } from '../../../core/time-ago';
import { CommentActionsMenuComponent } from '../components/comment-actions-menu/comment-actions-menu.component';
import { AnonymousBrowsingService } from '../../../core/anonymous-browsing.service';
import { SignInService } from '../../../core/sign-in.service';

@Component({
    selector: 'app-comment',
    imports: [CommonModule, FormsModule, RouterLink, GifPickerComponent, MarkdownEditorComponent, CommentActionsMenuComponent],
    template: `
    <div class="comment-item" [class.comment-depth-0]="depth === 0" [class.comment-depth-1]="depth > 0">
      <div class="comment-header">
        @if (!comment.isAnonymous) {
          <a [routerLink]="['/u', comment.authorUsername]" class="comment-avatar-link">
            @if (comment.authorAvatarUrl) {
              <img [src]="comment.authorAvatarUrl" alt="{{comment.authorUsername}} profile picture" class="avatar-img">
            }
            @if (!comment.authorAvatarUrl) {
              <span class="avatar-initials">{{ (comment.authorDisplayName || comment.authorUsername || '?')[0] | uppercase }}</span>
            }
          </a>
        }
        @if (comment.isAnonymous) {
          <span class="avatar-initials avatar-anon">A</span>
        }

        @if (!comment.isAnonymous) {
          <a [routerLink]="['/u', comment.authorUsername]" class="comment-author-name">
            <strong>{{ comment.authorDisplayName || comment.authorUsername }}</strong>
          </a>
        }
        @if (comment.isAnonymous) {
          <strong class="comment-author-name">Anonymous</strong>
        }

        @if (comment.authorId && postAuthorId && comment.authorId === postAuthorId) {
          <span class="author-tag">OP</span>
        }

        <span class="comment-time"><span class="sep" aria-hidden="true">·</span>{{ commentTime }}</span>
        @if (isCommentEdited()) {
          <span class="comment-edited-badge">Edited</span>
        }

        <div class="comment-actions-slot">
          <app-comment-actions-menu
            [postId]="postId"
            [commentId]="comment.id"
            [authorId]="comment.authorId"
            [authorUsername]="comment.authorUsername"
            (deleteRequested)="onDeleteRequested()"
            (editRequested)="startEditing()">
          </app-comment-actions-menu>
        </div>
      </div>

      @if (!editing) {
        <div class="comment-body" [innerHTML]="parsedContent"></div>
      }

      @if (editing) {
        <div class="edit-form">
          <app-markdown-editor
            [(value)]="editContent"
            placeholder="Edit your comment..."
            [rows]="3">
          </app-markdown-editor>
          <div class="edit-actions">
            <button class="btn-cancel btn-sm" (click)="cancelEditing()">Cancel</button>
            <button class="btn-submit btn-sm" [disabled]="!editContent.trim() || submitting" (click)="submitEdit()">Save</button>
          </div>
        </div>
      }

      <div class="comment-actions">
        <!-- The post action bar's pills and states: like is the signal, dislike stays neutral (R-22). -->
        <button type="button" class="action-pill btn-vote" [class.active-like]="comment.userVote === 1" [attr.aria-pressed]="comment.userVote === 1"
          [attr.aria-label]="'Like, ' + (comment.upvoteCount || 0) + ((comment.upvoteCount || 0) === 1 ? ' like' : ' likes')" (click)="vote(1)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
          <span aria-hidden="true">{{ comment.upvoteCount || 0 }}</span>
        </button>
        <button type="button" class="action-pill btn-vote" [class.active-dislike]="comment.userVote === -1" [attr.aria-pressed]="comment.userVote === -1"
          [attr.aria-label]="'Dislike, ' + (comment.downvoteCount || 0) + ((comment.downvoteCount || 0) === 1 ? ' dislike' : ' dislikes')" (click)="vote(-1)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"></path></svg>
          <span aria-hidden="true">{{ comment.downvoteCount || 0 }}</span>
        </button>
        @if (isLoggedIn) {
          <button type="button" class="action-pill btn-reply" (click)="toggleReply()">Reply</button>
        }
      </div>

      @if (replying) {
        <div class="reply-form">
          <div class="textarea-container">
            <app-markdown-editor
              [(value)]="replyContent"
              (valueChange)="onValueChange()"
              (editorKeydown)="onKeydown($event)"
              placeholder="Write a reply..."
              [rows]="2">
            </app-markdown-editor>
            @if (showMentions) {
              <div class="mention-dropdown">
                @for (u of mentionResults; track u; let i = $index) {
                  <div class="mention-item"
                    [class.active]="i === mentionSelectedIndex"
                    (click)="selectMention(u.username)">
                    @if (u.avatarUrl) {
                      <img [src]="u.avatarUrl" alt="avatar" class="mention-avatar" />
                    }
                    @if (!u.avatarUrl) {
                      <span class="mention-avatar avatar-initials">{{ u.username[0] | uppercase }}</span>
                    }
                    <span>{{ u.username }}</span>
                  </div>
                }
                @if (mentionLoading) {
                  <div class="mention-loading">Searching...</div>
                }
              </div>
            }
          </div>
          <div class="reply-actions">
            <button class="btn-submit btn-sm" [disabled]="!replyContent.trim() || submitting" (click)="submitReply()">Post reply</button>
            <div class="action-right">
              <button type="button" class="btn-gif" (click)="showGifPicker = !showGifPicker" aria-haspopup="dialog" [attr.aria-expanded]="showGifPicker">GIF</button>
              <button class="btn-cancel btn-sm" (click)="replying = false; replyContent = ''">Cancel</button>
            </div>
            <app-gif-picker
              [visible]="showGifPicker"
              (gifSelected)="onGifSelected($event)"
              (closed)="showGifPicker = false">
            </app-gif-picker>
          </div>
        </div>
      }

      @if (depth === 0 && comment.replies?.length) {
        <div class="replies">
          @for (reply of comment.replies; track reply) {
            <app-comment
              [comment]="reply"
              [depth]="1"
              [postId]="postId"
              [isLoggedIn]="isLoggedIn"
              [postAuthorId]="postAuthorId"
              (commentDeleted)="onChildDeleted($event)"
              (replyAdded)="onChildReplyAdded($event)">
            </app-comment>
          }
        </div>
      }
    </div>
    `,
    styles: [`
    .comment-item { }
    .author-tag {
      background: var(--signal);
      color: var(--on-signal);
      font-size: var(--fs-label);
      font-weight: 600;
      padding: var(--sp-xs);
      border-radius: var(--r-soft);
      margin-left: var(--sp-xs);
      display: inline-block;
      line-height: 1.3;
    }

    .comment-depth-0 {
      padding: var(--sp-lg) 0;
      border-top: 1px solid var(--rule);
    }
    .comment-depth-0:first-child {
      border-top: none;
    }

    .comment-depth-1 {
      position: relative;
      margin-left: var(--sp-xl);
      padding-left: var(--sp-lg);
      padding-top: var(--sp-md);
      padding-bottom: 0;
    }
    .comment-depth-1::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 1px;
      background: var(--rule);
    }

    .comment-header { display: flex; align-items: center; gap: var(--sp-sm); margin-bottom: var(--sp-sm); }

    .comment-avatar-link { display: inline-flex; align-items: center; justify-content: center; text-decoration: none; transition: opacity 0.2s; flex-shrink: 0; }
    .comment-avatar-link:hover { opacity: 0.8; }
    .comment-depth-0 .avatar-img, .comment-depth-0 .avatar-initials { width: 36px; height: 36px; font-size: var(--fs-base); }
    .comment-depth-1 .avatar-img, .comment-depth-1 .avatar-initials { width: 32px; height: 32px; font-size: var(--fs-sm); }
    .avatar-anon { background: var(--rule); color: var(--muted); }

    .comment-author-name { color: var(--ink); text-decoration: none; }
    .comment-author-name:hover { text-decoration: underline; }
    /* Meta reads like a post's: author and time on one line, same size, UI face (R-21). */
    .comment-author-name strong { font-weight: 600; font-size: var(--fs-sm); }
    .comment-time { color: var(--muted); font-size: var(--fs-sm); white-space: nowrap; }
    .comment-time .sep { margin-right: var(--sp-xs); }

    .comment-edited-badge { color: var(--muted); font-size: var(--fs-label); font-weight: 600; }

    .comment-actions-slot { margin-left: auto; }

    /* Rules for the rendered Markdown inside live in shared/styles/prose.css (injected HTML). */
    .comment-body { margin: 0 0 var(--sp-sm); color: var(--ink); font-size: var(--fs-base); line-height: 1.6; overflow-wrap: anywhere; font-weight: 400; }

    .btn-delete:hover { opacity: 0.7; }

    .edit-form { margin-bottom: var(--sp-md); padding-left: var(--sp-sm); }
    .edit-actions { display: flex; justify-content: flex-end; gap: var(--sp-md); margin-top: var(--sp-sm); }

    .comment-actions { display: flex; align-items: center; gap: var(--sp-xs); margin-left: calc(-1 * var(--sp-sm)); }
    .btn-reply { color: var(--ink); }

    .reply-form { margin-top: var(--sp-sm); position: relative; border-left: 1px solid var(--rule); padding-left: var(--sp-md); margin-left: var(--sp-sm); }
    .textarea-container { position: relative; margin-bottom: var(--sp-sm); }

    /* Under the field and within the screen (R-20). */
    .mention-dropdown { position: absolute; top: 100%; left: 0; background: var(--paper); border: 1px solid var(--rule); border-radius: var(--r-soft); box-shadow: var(--shadow-overlay); width: min(250px, 100%); max-height: min(200px, 40dvh); overflow-y: auto; z-index: 1000; margin-top: var(--sp-xs); }
    .mention-item { padding: var(--sp-sm) var(--sp-md); cursor: pointer; display: flex; align-items: center; gap: var(--sp-sm); color: var(--ink); font-weight: 500; font-size: var(--fs-sm); }
    .mention-item:hover, .mention-item.active { background: var(--rule); }
    .mention-avatar { width: 24px; height: 24px; border-radius: var(--r-round); object-fit: cover; }
    .mention-loading { padding: var(--sp-sm) var(--sp-md); color: var(--muted); font-style: italic; font-size: var(--fs-sm); }

    .reply-actions { display: flex; justify-content: space-between; align-items: center; }
    .action-right { display: flex; align-items: center; gap: var(--sp-md); }
    .btn-submit { padding: var(--sp-sm) var(--sp-md); background: var(--ink); color: var(--paper); border: none; font-size: var(--fs-label); font-weight: 600; cursor: pointer; transition: opacity 0.2s ease; }
    .btn-submit:disabled { opacity: 0.3; }
    .btn-submit:hover:not(:disabled) { opacity: 0.8; }
    .btn-sm { padding: var(--sp-xs) var(--sp-sm); font-size: var(--fs-sm); }
    .btn-cancel { background: transparent; border: none; color: var(--muted); font-weight: 600; cursor: pointer; }

    @media (max-width: 767px) {
      .comment-depth-1 { margin-left: var(--sp-md); padding-left: var(--sp-md); }
      .comment-depth-0 .avatar-img, .comment-depth-0 .avatar-initials { width: 28px; height: 28px; font-size: var(--fs-sm); }
      .comment-depth-1 .avatar-img, .comment-depth-1 .avatar-initials { width: 24px; height: 24px; font-size: var(--fs-xs); }
      .reply-form { margin-left: 0; padding-left: var(--sp-md); }
      .btn-submit, .btn-cancel, .btn-gif { min-height: 44px; }
    }
    .btn-cancel:hover { color: var(--ink); }
    .btn-gif { background: transparent; border: 1px solid var(--ink); color: var(--ink); cursor: pointer; padding: var(--sp-xs) var(--sp-sm); font-size: var(--fs-label); font-weight: 600; }
    .btn-gif:hover { background: var(--ink); color: var(--paper); }

    .replies { display: flex; flex-direction: column; margin-top: var(--sp-md); }
  `]
})
export class CommentComponent implements OnDestroy {
  @Input() comment!: CommentResponse;
  @Input() depth: number = 0;
  @Input() postId!: string;
  @Input() isLoggedIn: boolean = false;
  @Input() postAuthorId?: string | null = null;

  @Output() commentDeleted = new EventEmitter<CommentResponse>();
  @Output() replyAdded = new EventEmitter<CommentResponse>();

  @ViewChild(MarkdownEditorComponent) markdownEditor!: MarkdownEditorComponent;

  replying = false;
  replyContent = '';
  submitting = false;

  editing = false;
  editContent = '';

  showGifPicker = false;

  showMentions = false;
  mentionResults: any[] = [];
  mentionLoading = false;
  mentionSelectedIndex = 0;
  mentionSearchTerm = '';
  mentionStartIndex = -1;
  private mentionSearch$ = new Subject<string>();
  private mentionSub?: Subscription;

  constructor(
    private commentService: CommentService,
    private userService: UserService,
    private toastService: ToastService,
    private anonymousBrowsingService: AnonymousBrowsingService,
    private router: Router,
    private signIn: SignInService
  ) {
    this.mentionSub = this.mentionSearch$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(query => query.length > 0
        ? this.userService.searchUsers(query)
        : of([])
      )
    ).subscribe(users => {
      this.mentionResults = users;
      this.mentionSelectedIndex = 0;
      this.mentionLoading = false;
    });
  }

  ngOnDestroy(): void {
    this.mentionSub?.unsubscribe();
  }

  get parsedContent(): string {
    return marked.parse(this.comment?.content || '', { breaks: true }) as string;
  }

  get commentTime(): string {
    return timeAgo(this.comment?.createdAt || '');
  }

  isCommentEdited(): boolean {
    if (!this.comment || !this.comment.updatedAt || !this.comment.createdAt) return false;
    return new Date(this.comment.updatedAt).getTime() - new Date(this.comment.createdAt).getTime() > 1000;
  }

  toggleReply(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    this.replying = !this.replying;
    if (this.replying) {
      this.replyContent = `@${this.comment.authorUsername} `;
      setTimeout(() => {
        if (this.markdownEditor) this.markdownEditor.focus();
      }, 0);
    }
  }

  onValueChange(): void {
    const val = this.replyContent;
    const cursorPos = this.markdownEditor?.cursorPos ?? val.length;

    const textBeforeCursor = val.substring(0, cursorPos);
    const mentionMatch = textBeforeCursor.match(/@(\w*)$/);

    if (mentionMatch) {
      this.showMentions = true;
      this.mentionSearchTerm = mentionMatch[1];
      this.mentionStartIndex = mentionMatch.index!;
      this.mentionSearch$.next(this.mentionSearchTerm);
    } else {
      this.closeMentions();
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (this.showMentions && this.mentionResults.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.mentionSelectedIndex = (this.mentionSelectedIndex + 1) % this.mentionResults.length;
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.mentionSelectedIndex = (this.mentionSelectedIndex - 1 + this.mentionResults.length) % this.mentionResults.length;
      } else if (event.key === 'Enter' && this.showMentions) {
        event.preventDefault();
        this.selectMention(this.mentionResults[this.mentionSelectedIndex].username);
      } else if (event.key === 'Escape') {
        this.closeMentions();
      }
    }
  }

  selectMention(username: string): void {
    if (!this.markdownEditor) return;
    const cursorPos = this.markdownEditor.cursorPos;
    const before = this.replyContent.substring(0, this.mentionStartIndex);
    const after = this.replyContent.substring(cursorPos);
    this.replyContent = `${before}@${username} ${after}`;
    this.closeMentions();
    this.markdownEditor.focus();
  }

  closeMentions(): void {
    this.showMentions = false;
    this.mentionResults = [];
    this.mentionStartIndex = -1;
  }

  onGifSelected(url: string): void {
    const markdown = `![gif](${url})`;
    if (this.markdownEditor) {
      this.markdownEditor.insertAtCursorPos(markdown);
    } else {
      this.replyContent += markdown;
    }
  }

  submitReply(): void {
    if (!this.replyContent.trim()) return;
    this.submitting = true;

    // Flatten parentId if depth > 0 to enforce 2-level max nesting
    const targetParentId = this.depth === 0 ? this.comment.id : (this.comment.parentId || this.comment.id);

    this.commentService.createComment(this.postId, this.replyContent, targetParentId).subscribe({
      next: (res) => {
        this.replyAdded.emit(res);
        this.replying = false;
        this.replyContent = '';
        this.submitting = false;
      },
      error: () => this.submitting = false
    });
  }

  onDeleteRequested(): void {
    this.commentDeleted.emit(this.comment);
  }

  startEditing(): void {
    this.editing = true;
    this.editContent = this.comment.content;
  }

  cancelEditing(): void {
    this.editing = false;
    this.editContent = '';
  }

  submitEdit(): void {
    if (!this.editContent.trim()) return;
    this.submitting = true;

    this.commentService.updateComment(this.postId, this.comment.id, this.editContent).subscribe({
      next: (res) => {
        this.comment.content = res.content;
        this.comment.updatedAt = res.updatedAt;
        this.editing = false;
        this.submitting = false;
      },
      error: () => this.submitting = false
    });
  }

  vote(direction: number): void {
    if (!this.isLoggedIn) {
      this.signIn.require('vote');
      return;
    }
    if (!this.anonymousBrowsingService.interceptAction()) return;

    const newDirection = this.comment.userVote === direction ? 0 : direction;
    const previousVote = this.comment.userVote || 0;
    const previousUpvoteCount = this.comment.upvoteCount ?? 0;
    const previousDownvoteCount = this.comment.downvoteCount ?? 0;

    if (previousVote === 1) this.comment.upvoteCount = Math.max(0, (this.comment.upvoteCount || 0) - 1);
    if (previousVote === -1) this.comment.downvoteCount = Math.max(0, (this.comment.downvoteCount || 0) - 1);

    if (newDirection === 1) this.comment.upvoteCount = (this.comment.upvoteCount || 0) + 1;
    if (newDirection === -1) this.comment.downvoteCount = (this.comment.downvoteCount || 0) + 1;

    this.comment.userVote = newDirection;

    this.commentService.voteComment(this.postId, this.comment.id, newDirection).subscribe({
      error: () => {
        this.comment!.userVote = previousVote;
        this.comment!.upvoteCount = previousUpvoteCount;
        this.comment!.downvoteCount = previousDownvoteCount;
      }
    });
  }

  onChildDeleted(child: CommentResponse): void {
    if (this.comment.replies) {
      const idx = this.comment.replies.indexOf(child);
      if (idx > -1) {
        this.comment.replies.splice(idx, 1);
        this.toastService.showUndo('Reply deleted.', () => {
          this.comment.replies!.splice(idx, 0, child);
        }, () => {
          this.commentService.deleteComment(this.postId, child.id).subscribe();
        });
      }
    }
  }

  onChildReplyAdded(reply: CommentResponse): void {
    // If a child emits a reply, it actually targets this root component as the parent (flattened)
    this.replyAdded.emit(reply);
  }
}
