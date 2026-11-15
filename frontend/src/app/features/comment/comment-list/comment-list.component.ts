import { Component, Input, OnInit, OnDestroy, Output, EventEmitter, ViewChild } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth.service';
import { CommentService, CommentResponse } from '../../../core/comment.service';
import { ToastService } from '../../../core/toast.service';
import { CommentComponent } from '../comment/comment.component';
import { UserService } from '../../../core/user.service';
import { GifPickerComponent } from '../gif-picker/gif-picker.component';
import { MarkdownEditorComponent } from '../../shared/markdown-editor/markdown-editor.component';
import { AnonymousBrowsingService } from '../../../core/anonymous-browsing.service';
import { CommentSkeletonComponent } from '../../../shared/components/comment-skeleton.component';

@Component({
    selector: 'app-comment-list',
    imports: [FormsModule, RouterLink, CommentComponent, GifPickerComponent, MarkdownEditorComponent, CommentSkeletonComponent],
    template: `
    <div class="comments-section">
      <h3>Comments</h3>

      <!-- Phones: one line until tapped, so the thread starts above the fold (R-20). -->
      @if (isLoggedIn) {
        <div class="comment-form" [class.open]="composerOpen || !!newComment">
          <button type="button" class="composer-collapsed" (click)="openComposer()">Add a comment</button>
          <div class="comment-editor-row">
            @if (currentUser?.avatarUrl) {
              <div class="img-wrapper comment-avatar-wrapper">
                @if (!isImageLoaded(currentUser.avatarUrl)) {
                  <div class="skeleton skeleton-overlay"></div>
                }
                <img [src]="currentUser.avatarUrl" (load)="onImageLoaded(currentUser.avatarUrl)" class="comment-avatar" alt="Your avatar" />
              </div>
            }
            @if (!currentUser?.avatarUrl) {
              <div class="comment-avatar comment-avatar--placeholder">{{ (currentUser?.displayName ?? currentUser?.username ?? '?')[0] }}</div>
            }
            <div class="comment-editor-body">
              <div class="textarea-container">
                <app-markdown-editor
                  [(value)]="newComment"
                  (valueChange)="onValueChange()"
                  (editorKeydown)="onKeydown($event)"
                  placeholder="Write a comment..."
                  [rows]="3">
                </app-markdown-editor>
                @if (showMentions) {
                  <div class="mention-dropdown">
                    @for (u of mentionResults; track u; let i = $index) {
                      <div class="mention-item"
                        [class.active]="i === mentionSelectedIndex"
                        (click)="selectMention(u.username)">
                        <div class="img-wrapper mention-avatar">
                          @if (u.avatarUrl && !isImageLoaded(u.avatarUrl)) {
                            <div class="skeleton skeleton-overlay"></div>
                          }
                          <img [src]="u.avatarUrl || 'assets/default-avatar.png'" (load)="u.avatarUrl && onImageLoaded(u.avatarUrl)" alt="avatar" />
                        </div>
                        <span>{{ u.username }}</span>
                      </div>
                    }
                    @if (mentionLoading) {
                      <div class="mention-loading">Searching...</div>
                    }
                  </div>
                }
              </div>
              <div class="form-actions">
                <button class="btn-submit" [disabled]="!newComment.trim() || submitting" (click)="addComment()">
                  {{ submitting ? 'Posting…' : 'Post comment' }}
                </button>
                <button type="button" class="btn-gif" (click)="showGifPicker = !showGifPicker" aria-haspopup="dialog" [attr.aria-expanded]="showGifPicker">GIF</button>
                @if (!newComment) {
                  <button type="button" class="btn-collapse" (click)="composerOpen = false">Cancel</button>
                }
                <app-gif-picker
                  [visible]="showGifPicker"
                  (gifSelected)="onGifSelected($event)"
                  (closed)="showGifPicker = false">
                </app-gif-picker>
              </div>
            </div>
          </div>
        </div>
      } @else {
        <p class="login-prompt">
          <a routerLink="/login" [queryParams]="{ redirectUrl: currentUrl }">Sign in</a>
          to join the conversation.
        </p>
      }


      @if (loading) {
        <app-comment-skeleton></app-comment-skeleton>
      }
      @if (!loading && comments.length === 0) {
        <div class="empty">
          No comments yet. Be the first to comment.
        </div>
      }

      @if (!loading) {
        <div class="comment-list">
          @for (c of comments; track c) {
            <app-comment
              [comment]="c"
              [depth]="0"
              [postId]="postId"
              [isLoggedIn]="isLoggedIn"
              [postAuthorId]="postAuthorId"
              (commentDeleted)="onCommentDeleted($event)"
              (replyAdded)="onRootReplyAdded(c, $event)">
            </app-comment>
          }
        </div>
      }
    </div>
    `,
    styles: [`
    .comments-section { margin-top: var(--sp-lg); padding-top: var(--sp-lg); border-top: 1px solid var(--rule); }
    h3 { margin: 0 0 var(--sp-md); font-size: var(--fs-lg); color: var(--ink); font-weight: 600; }

    .comment-form { margin-bottom: var(--sp-lg); position: relative; }
    .textarea-container { position: relative; }

    /* Opens under the field and never wider or taller than the screen allows, so it does
       not run up under the fixed header (R-20). */
    .mention-dropdown { position: absolute; top: 100%; left: 0; background: var(--paper); border: 1px solid var(--rule); border-radius: var(--r-soft); box-shadow: var(--shadow-overlay); width: min(250px, 100%); max-height: min(200px, 40dvh); overflow-y: auto; z-index: 1000; margin-top: var(--sp-xs); }
    .mention-item { display: flex; align-items: center; gap: var(--sp-sm); padding: var(--sp-sm) var(--sp-md); cursor: pointer; border-bottom: 1px solid var(--rule); }
    .mention-item:last-child { border-bottom: none; }
    .mention-item:hover, .mention-item.active { background: var(--hover); }
    .mention-item img { width: 24px; height: 24px; border-radius: var(--r-round); object-fit: cover; }
    .mention-item span { font-size: var(--fs-sm); color: var(--ink); font-weight: 500; }
    .mention-loading { padding: var(--sp-sm); text-align: center; color: var(--muted); font-size: var(--fs-sm); }

    .form-actions { display: flex; align-items: center; gap: var(--sp-sm); margin-top: var(--sp-sm); position: relative; }
    .btn-submit { padding: var(--sp-sm) var(--sp-md); background: var(--signal); color: var(--on-signal); border: none; border-radius: var(--r-soft); font-size: var(--fs-sm); font-weight: 500; cursor: pointer; transition: background-color 0.2s ease; }
    .btn-submit:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-submit:hover:not(:disabled) { background: var(--signal-strong); }
    .btn-gif { background: transparent; border: 1px dashed var(--rule); color: var(--ink); border-radius: var(--r-soft); cursor: pointer; padding: var(--sp-sm) var(--sp-md); font-size: var(--fs-sm); font-weight: 600; }
    .btn-gif:hover { background: var(--hover); border-color: var(--muted); }
    .btn-collapse { display: none; background: none; border: none; color: var(--muted); font-size: var(--fs-sm); font-weight: 600; cursor: pointer; margin-left: auto; }
    .composer-collapsed { display: none; }
    @media (max-width: 767px) {
      .comment-form:not(.open) .comment-editor-row { display: none; }
      .comment-form:not(.open) .composer-collapsed {
        display: flex; align-items: center; width: 100%; min-height: 44px;
        padding: 0 var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-round);
        background: var(--paper); color: var(--muted); font-size: var(--fs-base); text-align: left; cursor: text;
      }
      .comment-form.open .btn-collapse { display: inline-flex; }
      .comment-avatar, .comment-avatar-wrapper { display: none; }
      .btn-submit, .btn-gif, .btn-collapse { min-height: 44px; }
    }

    .loading, .empty { color: var(--muted); font-size: var(--fs-sm); padding: var(--sp-sm) 0; text-align: center; }
    .comment-list { display: flex; flex-direction: column; }

    .login-prompt { color: var(--muted); font-size: var(--fs-sm); padding: var(--sp-sm) 0; }
    .login-prompt a { color: var(--signal); font-weight: 500; text-decoration: none; }
    .login-prompt a:hover { text-decoration: underline; }
    .comment-editor-row { display: flex; gap: var(--sp-sm); align-items: flex-start; }
    .comment-avatar { width: 32px; height: 32px; border-radius: var(--r-round); object-fit: cover; flex-shrink: 0; margin-top: 6px; }
.comment-avatar-wrapper { width: 32px; height: 32px; border-radius: var(--r-round); flex-shrink: 0; }
.comment-editor-body { flex: 1; }
.mention-avatar { width: 24px; height: 24px; border-radius: var(--r-round); flex-shrink: 0; }
    .comment-avatar--placeholder { background: var(--surface); display: flex; align-items: center; justify-content: center; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
  `]
})
export class CommentListComponent implements OnInit, OnDestroy {
  @Input() postId!: string;
  @Input() postAuthorId?: string | null = null;
  @Output() totalCount = new EventEmitter<number>();
  comments: CommentResponse[] = [];

  newComment = '';
  submitting = false;
  loading = false;
  isLoggedIn = false;
  currentUser: any = null;
  currentUrl = '';
  loadedImages = new Set<string>();

  onImageLoaded(url: string): void {
    this.loadedImages.add(url);
  }

  isImageLoaded(url: string): boolean {
    return this.loadedImages.has(url);
  }

  @ViewChild(MarkdownEditorComponent) markdownEditor!: MarkdownEditorComponent;
  showGifPicker = false;
  /** Phones only: the composer is a one-line prompt until it is opened. */
  composerOpen = false;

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
    private authService: AuthService,
    private userService: UserService,
    private router: Router,
    private toastService: ToastService,
    private anonymousBrowsingService: AnonymousBrowsingService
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

  ngOnInit(): void {
    this.currentUrl = this.router.url;
    this.authService.checkAuth().subscribe(u => {
      this.currentUser = u;
      this.isLoggedIn = u !== null;
    });
    this.loadComments();
  }

  ngOnDestroy(): void {
    this.mentionSub?.unsubscribe();
  }

  loadComments(): void {
    this.loading = true;
    this.commentService.getComments(this.postId).subscribe({
      next: (res) => {
        this.comments = res || [];
        // Replies count too, matching the feed's comment count (R-21).
        this.emitCount();
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  addComment(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.newComment.trim()) return;
    this.submitting = true;
    this.commentService.createComment(this.postId, this.newComment).subscribe({
      next: (comment) => {
        comment.replies = [];
        this.comments = [comment, ...this.comments];
        this.emitCount();
        this.newComment = '';
        this.composerOpen = false;
        this.submitting = false;
      },
      error: () => {
        this.submitting = false;
        this.toastService.showError('Could not post comment. Try again.');
      }
    });
  }

  openComposer(): void {
    this.composerOpen = true;
    setTimeout(() => this.markdownEditor?.focus());
  }

  onValueChange(): void {
    const val = this.newComment;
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
    const before = this.newComment.substring(0, this.mentionStartIndex);
    const after = this.newComment.substring(cursorPos);
    this.newComment = `${before}@${username} ${after}`;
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
      this.newComment += markdown;
    }
  }

  onCommentDeleted(comment: CommentResponse): void {
    const idx = this.comments.indexOf(comment);
    if (idx > -1) {
      this.comments.splice(idx, 1);
      this.emitCount();
      this.toastService.showUndo('Comment deleted.', () => {
        this.comments.splice(idx, 0, comment);
        this.emitCount();
      }, () => {
        this.commentService.deleteComment(this.postId, comment.id).subscribe();
      });
    }
  }

  onRootReplyAdded(root: CommentResponse, reply: CommentResponse): void {
    if (!root.replies) root.replies = [];
    root.replies.push(reply);
    this.emitCount();
  }

  private emitCount(): void {
    this.totalCount.emit(countWithReplies(this.comments));
  }
}

export function countWithReplies(comments: CommentResponse[]): number {
  return comments.reduce((n, c) => n + 1 + countWithReplies(c.replies ?? []), 0);
}
