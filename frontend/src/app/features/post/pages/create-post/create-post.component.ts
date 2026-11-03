import { Component, HostListener, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { PostService, CreatePostRequest, FeedPostResponse } from '../../../../core/post.service';
import { CommunityService, CommunityResponse, CommunityTagResponse } from '../../../../core/community.service';
import { AuthService } from '../../../../core/auth.service';
import { ToastService } from '../../../../core/toast.service';
import { HasUnsavedChanges } from '../../../../core/unsaved-changes.guard';
import { MarkdownEditorComponent } from '../../../shared/markdown-editor/markdown-editor.component';
import { environment } from '../../../../../environments/environment';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm'];
const MAX_FILES = 4;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
/** `posts.title` is VARCHAR(255) (V7). */
export const TITLE_MAX = 255;
/** A schedule must be at least this far ahead, so it is still in the future when it reaches the server. */
const SCHEDULE_LEAD_MS = 5 * 60 * 1000;
const AUTOSAVE_PREFIX = 'vayam.composer.';

/** One attached file. It uploads as soon as it is chosen (R-25). */
export interface MediaItem {
  name: string;
  kind: 'image' | 'video';
  previewUrl: string;
  file: File | null;
  state: 'uploading' | 'done' | 'error';
  progress: number;
  url: string | null;
  error?: string;
  sub?: Subscription;
}

interface Autosave {
  request: CreatePostRequest;
  draftId: string | null;
  scheduleEnabled: boolean;
  scheduleDate: string;
  mediaUrls: string[];
  savedAt: string;
}

@Component({
  selector: 'app-create-post',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MarkdownEditorComponent],
  template: `
    <div class="create-post-page">
      <button type="button" class="back-link" (click)="goBack()">&larr; Back</button>

      <div *ngIf="!authenticated" class="login-prompt">
        You must <a routerLink="/login" [queryParams]="{ redirectUrl: '/posts/new' }">sign in</a> to create a post.
      </div>

      <div class="form-card" *ngIf="authenticated">
        <h1>Create post</h1>

        <div class="restore-banner" *ngIf="restorable" role="status">
          <span>You have an unsaved post from {{ restorable.savedAt | date:'short' }}.</span>
          <span class="restore-actions">
            <button type="button" class="btn-link" (click)="restore()">Restore</button>
            <button type="button" class="btn-link" (click)="discardAutosave()">Discard</button>
          </span>
        </div>

        <form (ngSubmit)="submit()" novalidate>
          <div class="form-group">
            <label for="title">Title</label>
            <input
              id="title"
              name="title"
              [(ngModel)]="request.title"
              (ngModelChange)="onEdited(); titleError = ''"
              [attr.maxlength]="TITLE_MAX"
              [attr.aria-invalid]="!!titleError || null"
              [attr.aria-describedby]="titleError ? 'title-error' : null"
              placeholder="Post title"
            />
            <div class="error-hint" id="title-error" *ngIf="titleError">{{ titleError }}</div>
          </div>

          <div class="form-group">
            <label for="content">Body</label>
            <app-markdown-editor
              inputId="content"
              [invalid]="!!contentError"
              [describedBy]="contentError ? 'content-error' : null"
              [(value)]="request.content"
              (valueChange)="onEdited(); contentError = ''"
              [rows]="6"
              placeholder="What's on your mind?"
            ></app-markdown-editor>
            <div class="error-hint" id="content-error" *ngIf="contentError">{{ contentError }}</div>
          </div>

          <div class="form-group">
            <label for="media-input">Media</label>
            <div class="media-upload-area">
              <input
                #fileInput
                id="media-input"
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm"
                multiple
                (change)="onFileSelect($event)"
                hidden
              />
              <button type="button" class="btn-add-media" (click)="fileInput.click()" [disabled]="media.length >= MAX_FILES">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 16 5-5 3 3 4-4 6 6"/></svg>
                Add image or video
              </button>
              <span class="media-hint">{{ media.length }}/{{ MAX_FILES }} files</span>
            </div>
            <ul class="media-previews" *ngIf="media.length > 0">
              <li class="media-preview-item" *ngFor="let item of media; let i = index" [class.has-error]="item.state === 'error'">
                <img *ngIf="item.kind === 'image'" [src]="item.previewUrl" class="preview-thumb" alt="" />
                <div *ngIf="item.kind === 'video'" class="preview-video-label">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                  {{ item.name }}
                </div>
                <div class="media-status" *ngIf="item.state === 'uploading'">
                  <progress max="100" [value]="item.progress" [attr.aria-label]="'Uploading ' + item.name"></progress>
                </div>
                <div class="media-status media-status-error" *ngIf="item.state === 'error'" role="alert">
                  <span>{{ item.error }}</span>
                  <button type="button" class="btn-link" (click)="retry(item)" *ngIf="item.file">Retry</button>
                </div>
                <button type="button" class="btn-remove-media" (click)="removeMedia(i)" [attr.aria-label]="'Remove ' + item.name">&times;</button>
              </li>
            </ul>
            <div class="media-error" *ngIf="mediaError" role="alert">{{ mediaError }}</div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="postType">Type</label>
              <select id="postType" name="postType" [(ngModel)]="request.postType" (ngModelChange)="onEdited()">
                <option value="GENERAL">General</option>
                <option value="ACHIEVEMENT">Achievement</option>
                <option value="PROJECT">Project</option>
                <option value="JOB">Job</option>
              </select>
            </div>

            <div class="form-group" *ngIf="!isCommunityLocked">
              <label for="community">Community (optional)</label>
              <select id="community" name="community" [(ngModel)]="request.communityId" (ngModelChange)="onCommunityChange($event); onEdited(); formError = ''">
                <option [ngValue]="null">None — global post</option>
                <optgroup label="Your communities" *ngIf="myCommunities.length > 0">
                  <option *ngFor="let c of myCommunities" [ngValue]="c.id" [disabled]="!canPostIn(c)">
                    {{ c.name }}{{ canPostIn(c) ? '' : ' (moderators only)' }}
                  </option>
                </optgroup>
                <optgroup label="Join to post" *ngIf="otherCommunities.length > 0">
                  <option *ngFor="let c of otherCommunities" [ngValue]="c.id">{{ c.name }}</option>
                </optgroup>
              </select>
              <div class="join-notice" *ngIf="joinTarget as c" role="status">
                <span>Join c/{{ c.slug }} to post there.</span>
                <button type="button" class="btn-link" (click)="joinTargetCommunity()" [disabled]="joining">
                  {{ joining ? 'Joining…' : 'Join to post' }}
                </button>
              </div>
            </div>

            <div class="form-group locked-community" *ngIf="isCommunityLocked && lockedCommunity">
              <label>Posting in community</label>
              <div class="locked-community-display">
                <span class="community-name">{{ lockedCommunity.name }}</span>
                <span class="community-slug">c/{{ lockedCommunity.slug }}</span>
              </div>
            </div>

            <div class="form-group" *ngIf="request.communityId && tags.length > 0">
              <label for="tag">Tag (optional)</label>
              <select id="tag" name="tag" [(ngModel)]="request.tagId" (ngModelChange)="onEdited()">
                <option [ngValue]="null">None</option>
                <option *ngFor="let t of tags" [ngValue]="t.id" [style.color]="t.color">
                  {{ t.name }}
                </option>
              </select>
            </div>
          </div>

          <div class="form-group checkbox-group">
            <label class="checkbox-label">
              <input type="checkbox" name="isAnonymous" [(ngModel)]="request.isAnonymous" (ngModelChange)="onEdited()" />
              <span>Post anonymously</span>
            </label>
          </div>

          <div class="form-group">
            <label class="checkbox-label">
              <input type="checkbox" [(ngModel)]="scheduleEnabled" (ngModelChange)="onEdited(); scheduleError = ''" name="scheduleEnabled" />
              <span>Schedule for later</span>
            </label>
            <div *ngIf="scheduleEnabled" class="schedule-fields">
              <label for="scheduleDate" class="visually-hidden">Publish at</label>
              <input
                id="scheduleDate"
                type="datetime-local"
                [(ngModel)]="scheduleDate"
                (ngModelChange)="onEdited(); scheduleError = ''"
                name="scheduleDate"
                [min]="scheduleMin"
                [attr.aria-invalid]="!!scheduleError || null"
                [attr.aria-describedby]="scheduleError ? 'schedule-error' : 'schedule-zone'"
                class="form-input schedule-date-input"
              />
              <div class="media-hint" id="schedule-zone">Your time zone: {{ timeZone }}</div>
              <div class="error-hint" id="schedule-error" *ngIf="scheduleError">{{ scheduleError }}</div>
            </div>
          </div>

          <div class="form-actions">
            <button type="button" class="btn-draft" (click)="saveDraft()" [disabled]="submitting">
              {{ savingDraft ? 'Saving…' : 'Save draft' }}
            </button>
            <button type="submit" class="btn-submit" [disabled]="submitting">
              <span class="spinner" *ngIf="submitting && !savingDraft"></span>
              {{ submitting && !savingDraft ? (scheduleLabel ? 'Scheduling…' : 'Publishing…') : (scheduleLabel ? 'Schedule for ' + scheduleLabel : 'Publish') }}
            </button>
            <span class="draft-status" *ngIf="draftId && !dirty && !formError">Draft saved</span>
          </div>
          <div class="error-message" *ngIf="formError" role="alert">{{ formError }}</div>

          <div class="drafts-section" *ngIf="drafts.length > 0">
            <h3>Your drafts</h3>
            <button type="button" class="draft-item" *ngFor="let draft of drafts" (click)="loadDraft(draft)" [class.current]="draft.id === draftId">
              <span class="draft-title">{{ draft.title || 'Untitled' }}</span>
              <span class="draft-date">{{ draft.updatedAt | date:'short' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .create-post-page {
      max-width: var(--container-feed);
      margin: 0 auto;
      padding: var(--sp-lg) var(--sp-md);
    }
    .back-link {
      color: var(--signal);
      background: none;
      border: none;
      padding: 0;
      cursor: pointer;
      font-size: var(--fs-sm);
      font-weight: 500;
      display: inline-block;
      margin-bottom: var(--sp-md);
    }
    .back-link:hover { text-decoration: underline; }
    .login-prompt {
      text-align: center;
      padding: var(--sp-2xl) 0;
      color: var(--muted);
      font-size: var(--fs-base);
    }
    .login-prompt a { color: var(--signal); }
    .form-card {
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      padding: var(--sp-lg);
    }
    .form-card h1 {
      margin: 0 0 var(--sp-lg);
      font-size: var(--fs-lg);
      color: var(--ink);
    }
    .form-group {
      margin-bottom: var(--sp-md);
    }
    .form-group label {
      display: block;
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--muted);
      margin-bottom: var(--sp-xs);
    }
    .form-group input, .form-group textarea, .form-group select {
      width: 100%;
      padding: var(--sp-sm) var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      font-size: var(--fs-base);
      font-family: inherit;
      box-sizing: border-box;
      background: var(--paper);
      color: var(--ink);
    }
    .form-group input:focus, .form-group textarea:focus, .form-group select:focus {
      border-color: var(--signal);
    }
    .form-group input[aria-invalid="true"] { border-color: var(--danger); }
    .form-row {
      display: flex;
      gap: var(--sp-md);
    }
    .form-row .form-group {
      flex: 1;
    }
    .checkbox-group {
      margin-top: var(--sp-sm);
    }
    .checkbox-label {
      display: flex !important;
      align-items: center;
      gap: var(--sp-sm);
      cursor: pointer;
      font-weight: 400 !important;
    }
    .checkbox-label input {
      width: auto;
    }
    .schedule-date-input {
      margin-top: var(--sp-sm);
    }
    .visually-hidden {
      position: absolute !important;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
    .error-hint {
      color: var(--danger);
      font-size: var(--fs-sm);
      margin-top: var(--sp-xs);
    }
    .restore-banner, .join-notice {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sp-sm);
      padding: var(--sp-sm) var(--sp-md);
      margin-bottom: var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      background: var(--hover);
      font-size: var(--fs-sm);
      color: var(--ink);
    }
    .join-notice { margin: var(--sp-sm) 0 0; }
    .restore-actions { display: flex; gap: var(--sp-md); }
    .btn-link {
      background: none;
      border: none;
      padding: 0;
      color: var(--signal-strong);
      font-size: var(--fs-sm);
      font-weight: 600;
      cursor: pointer;
    }
    .btn-link:hover:not(:disabled) { text-decoration: underline; }
    .btn-link:disabled { opacity: 0.6; cursor: not-allowed; }
    .media-upload-area {
      display: flex;
      align-items: center;
      gap: var(--sp-md);
    }
    .btn-add-media {
      display: inline-flex;
      align-items: center;
      gap: var(--sp-sm);
      background: var(--hover);
      border: 1px dashed var(--rule);
      border-radius: var(--r-soft);
      padding: var(--sp-sm) var(--sp-md);
      font-size: var(--fs-sm);
      cursor: pointer;
      color: var(--muted);
    }
    .btn-add-media:hover:not(:disabled) {
      border-color: var(--signal);
      color: var(--signal);
    }
    .btn-add-media:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .media-hint {
      font-size: var(--fs-sm);
      color: var(--muted);
    }
    .media-previews {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sp-sm);
      margin: var(--sp-md) 0 0;
      padding: 0;
      list-style: none;
    }
    .media-preview-item {
      position: relative;
      width: 100px;
      height: 100px;
      border-radius: var(--r-soft);
      overflow: hidden;
      border: 1px solid var(--rule);
      background: var(--hover);
    }
    .media-preview-item.has-error { border-color: var(--danger); }
    .preview-thumb {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .preview-video-label {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      font-size: var(--fs-xs);
      color: var(--muted);
      text-align: center;
      padding: var(--sp-xs);
      word-break: break-all;
    }
    .media-status {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      padding: var(--sp-xs);
      background: var(--surface);
      font-size: var(--fs-xs);
    }
    .media-status progress { width: 100%; display: block; }
    .media-status-error {
      display: flex;
      flex-direction: column;
      gap: var(--sp-xs);
      color: var(--danger);
    }
    .media-status-error .btn-link { font-size: var(--fs-xs); align-self: flex-start; }
    .btn-remove-media {
      position: absolute;
      top: 2px;
      right: 2px;
      width: 22px;
      height: 22px;
      border-radius: var(--r-round);
      border: none;
      background: var(--scrim);
      color: var(--on-scrim);
      font-size: var(--fs-base);
      line-height: 1;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .btn-remove-media:hover {
      background: var(--danger);
    }
    .media-error {
      color: var(--danger);
      font-size: var(--fs-sm);
      margin-top: var(--sp-xs);
    }
    .btn-submit {
      background: var(--signal);
      color: var(--on-signal);
      border: none;
      padding: var(--sp-sm) var(--sp-lg);
      border-radius: var(--r-soft);
      font-size: var(--fs-base);
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: var(--sp-sm);
    }
    .btn-submit:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .btn-submit:hover:not(:disabled) {
      background: var(--signal-strong);
    }
    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid color-mix(in srgb, var(--on-signal) 30%, transparent);
      border-top-color: var(--on-signal);
      border-radius: var(--r-round);
      animation: spin 0.6s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .form-actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sp-md);
      align-items: center;
    }
    .draft-status { font-size: var(--fs-sm); color: var(--muted); }
    .btn-draft {
      padding: var(--sp-sm) var(--sp-lg);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      background: transparent;
      color: var(--muted);
      cursor: pointer;
      font-size: var(--fs-base);
    }
    .btn-draft:hover { background: var(--hover); }
    .drafts-section {
      margin-top: var(--sp-lg);
      border-top: 1px solid var(--rule);
      padding-top: var(--sp-md);
    }
    .drafts-section h3 { font-size: var(--fs-base); margin-bottom: var(--sp-sm); }
    .draft-item {
      display: flex;
      width: 100%;
      justify-content: space-between;
      align-items: center;
      padding: var(--sp-sm) var(--sp-md);
      border: none;
      border-radius: var(--r-soft);
      background: transparent;
      color: var(--ink);
      cursor: pointer;
      font-size: var(--fs-sm);
      text-align: left;
    }
    .draft-item:hover, .draft-item.current { background: var(--hover); }
    .draft-title { font-weight: 500; }
    .draft-date { color: var(--muted); font-size: var(--fs-sm); }
    .error-message {
      color: var(--danger);
      margin-top: var(--sp-sm);
      font-size: var(--fs-sm);
    }
    .locked-community-display {
      background: var(--hover);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      padding: var(--sp-sm) var(--sp-md);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: var(--fs-base);
      font-weight: 500;
    }
    .community-name { color: var(--ink); }
    .community-slug { color: var(--muted); font-size: var(--fs-sm); }
    @media (max-width: 767px) {
      .create-post-page { padding: var(--sp-md); }
      .form-card { padding: var(--sp-md); }
      .form-row { flex-direction: column; gap: 0; }
      .media-previews { flex-direction: column; }
      .media-preview-item { width: 100%; height: auto; aspect-ratio: 16/9; }
    }
  `]
})
export class CreatePostComponent implements OnInit, OnDestroy, HasUnsavedChanges {
  readonly MAX_FILES = MAX_FILES;
  readonly TITLE_MAX = TITLE_MAX;
  readonly timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  request: CreatePostRequest = this.emptyRequest();
  media: MediaItem[] = [];
  /** Set once the post exists as a draft; every later save or publish is a PUT to it (R-26). */
  draftId: string | null = null;

  myCommunities: CommunityResponse[] = [];
  otherCommunities: CommunityResponse[] = [];
  joining = false;
  authenticated = false;
  submitting = false;
  savingDraft = false;
  dirty = false;

  titleError = '';
  contentError = '';
  scheduleError = '';
  formError = '';
  mediaError = '';

  scheduleEnabled = false;
  scheduleDate = '';
  drafts: FeedPostResponse[] = [];
  isCommunityLocked = false;
  lockedCommunity: CommunityResponse | null = null;
  tags: CommunityTagResponse[] = [];
  restorable: Autosave | null = null;

  private autosaveKey: string | null = null;
  private autosaveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private postService: PostService,
    private communityService: CommunityService,
    private authService: AuthService,
    private toastService: ToastService,
    private router: Router,
    private route: ActivatedRoute,
    private location: Location,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    this.authService.checkAuth().subscribe(u => {
      this.authenticated = u !== null;
      if (!u) return;
      this.autosaveKey = AUTOSAVE_PREFIX + u.id;
      this.restorable = this.readAutosave();
      this.loadDrafts();
      this.loadCommunities();
    });

    this.route.queryParams.subscribe(params => {
      const communityIdParam = params['communityId'];
      if (communityIdParam) {
        this.isCommunityLocked = true;
        this.request.communityId = communityIdParam;
        this.loadLockedCommunity(communityIdParam);
      }
    });
  }

  ngOnDestroy(): void {
    this.flushAutosave();
    this.media.forEach(m => {
      m.sub?.unsubscribe();
      if (m.file) URL.revokeObjectURL(m.previewUrl);
    });
  }

  // --- Leaving the page -------------------------------------------------

  hasUnsavedChanges(): boolean {
    return this.dirty && !this.isEmpty();
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    this.flushAutosave();
    if (this.hasUnsavedChanges()) event.preventDefault();
  }

  /** Back to where the user came from, or the feed when the composer was opened directly. */
  goBack(): void {
    if (this.router.lastSuccessfulNavigation?.previousNavigation) this.location.back();
    else this.router.navigate(['/feed']);
  }

  onEdited(): void {
    this.dirty = true;
    if (this.autosaveTimer) clearTimeout(this.autosaveTimer);
    this.autosaveTimer = setTimeout(() => this.flushAutosave(), 500);
  }

  // --- Communities --------------------------------------------------------

  /** Your communities first, then public ones you could join (R-27). */
  loadCommunities(): void {
    this.communityService.getMyCommunities().subscribe({
      next: mine => {
        this.myCommunities = mine;
        this.communityService.listPublic(0, 100).subscribe({
          next: res => {
            const all: CommunityResponse[] = res.content || res;
            const joined = new Set(mine.map(c => c.id));
            this.otherCommunities = all.filter(c => !joined.has(c.id));
          },
          error: () => {}
        });
      },
      error: () => {}
    });
  }

  canPostIn(c: CommunityResponse): boolean {
    return c.visibility !== 'RESTRICTED' || ['OWNER', 'ADMIN', 'MOD'].includes(c.role);
  }

  /** The chosen community when the user has not joined it yet. */
  get joinTarget(): CommunityResponse | null {
    if (this.isCommunityLocked || !this.request.communityId) return null;
    return this.otherCommunities.find(c => c.id === this.request.communityId) ?? null;
  }

  joinTargetCommunity(): void {
    const c = this.joinTarget;
    if (!c) return;
    this.joining = true;
    this.communityService.join(c.id).subscribe({
      next: () => {
        this.joining = false;
        this.otherCommunities = this.otherCommunities.filter(o => o.id !== c.id);
        this.myCommunities = [...this.myCommunities, { ...c, isMember: true, role: 'MEMBER' }];
        if (!this.canPostIn(c)) {
          this.formError = `Only moderators can post in c/${c.slug}.`;
          this.request.communityId = null;
        }
        this.toastService.showSuccess(`Joined c/${c.slug}.`);
      },
      error: err => {
        this.joining = false;
        this.formError = err.error?.message || `Could not join c/${c.slug}.`;
      }
    });
  }

  loadLockedCommunity(id: string): void {
    this.communityService.getById(id).subscribe({
      next: (community) => {
        this.lockedCommunity = community;
        this.onCommunityChange(id);
      },
      error: () => {
        this.formError = 'Could not load the community.';
      }
    });
  }

  onCommunityChange(communityId: string | null, keepTagId: string | null = null): void {
    this.request.tagId = keepTagId;
    this.tags = [];
    if (communityId) {
      this.communityService.getTags(communityId).subscribe({
        next: (tags) => this.tags = tags,
        error: () => {}
      });
    }
  }

  // --- Media --------------------------------------------------------------

  onFileSelect(event: Event): void {
    this.mediaError = '';
    const input = event.target as HTMLInputElement;
    if (!input.files) return;
    const newFiles = Array.from(input.files);
    input.value = '';
    if (this.media.length + newFiles.length > MAX_FILES) {
      this.mediaError = `You can attach up to ${MAX_FILES} files.`;
      return;
    }
    for (const file of newFiles) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        this.mediaError = `"${file.name}" is not a supported image or video.`;
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        this.mediaError = `"${file.name}" is over the 10 MB limit.`;
        return;
      }
    }
    for (const file of newFiles) {
      const item: MediaItem = {
        name: file.name,
        kind: file.type.startsWith('video/') ? 'video' : 'image',
        previewUrl: URL.createObjectURL(file),
        file,
        state: 'uploading',
        progress: 0,
        url: null,
      };
      this.media.push(item);
      this.upload(item);
    }
    this.onEdited();
  }

  upload(item: MediaItem): void {
    if (!item.file) return;
    item.state = 'uploading';
    item.progress = 0;
    item.error = undefined;
    const formData = new FormData();
    formData.append('file', item.file);
    formData.append('prefix', 'posts');
    item.sub = this.http.post<{ objectName: string; url: string }>(
      `${environment.apiUrl}/storage/upload`, formData, { reportProgress: true, observe: 'events' }
    ).subscribe({
      next: e => {
        if (e.type === HttpEventType.UploadProgress && e.total) {
          item.progress = Math.round(100 * e.loaded / e.total);
        } else if (e.type === HttpEventType.Response && e.body) {
          item.url = e.body.url;
          item.state = 'done';
          item.progress = 100;
          this.onEdited();
        }
      },
      error: err => {
        item.state = 'error';
        item.error = err.error?.message || 'Upload failed.';
      }
    });
  }

  retry(item: MediaItem): void {
    this.upload(item);
  }

  removeMedia(index: number): void {
    const [item] = this.media.splice(index, 1);
    item.sub?.unsubscribe();
    if (item.file) URL.revokeObjectURL(item.previewUrl);
    this.mediaError = '';
    this.onEdited();
  }

  // --- Schedule -----------------------------------------------------------

  /** `datetime-local` value five minutes from now. */
  get scheduleMin(): string {
    return toLocalInput(new Date(Date.now() + SCHEDULE_LEAD_MS));
  }

  /** "Tue 4 Nov, 18:00" when a valid schedule is set, else null. */
  get scheduleLabel(): string | null {
    if (!this.scheduleEnabled || !this.scheduleDate) return null;
    const when = new Date(this.scheduleDate);
    if (isNaN(when.getTime())) return null;
    return formatSchedule(when);
  }

  // --- Drafts -------------------------------------------------------------

  loadDrafts(): void {
    this.postService.getDrafts(0, 10).subscribe({
      next: (res) => this.drafts = res.content || [],
      error: () => {}
    });
  }

  saveDraft(): void {
    this.clearErrors();
    if (!this.request.title.trim()) {
      this.titleError = 'Add a title to save a draft.';
      this.focus('title');
      return;
    }
    if (!this.mediaReady()) return;
    this.submitting = true;
    this.savingDraft = true;
    const body: CreatePostRequest = { ...this.request, mediaUrls: this.mediaUrls(), saveAsDraft: true, scheduledAt: undefined };
    const save = this.draftId ? this.postService.updatePost(this.draftId, body) : this.postService.createPost(body);
    save.subscribe({
      next: (post) => {
        this.draftId = post.id;
        this.submitting = false;
        this.savingDraft = false;
        this.dirty = false;
        this.clearAutosave();
        this.toastService.showSuccess('Draft saved.');
        this.loadDrafts();
      },
      error: (err) => {
        this.formError = err.error?.message || 'Could not save the draft. Try again.';
        this.submitting = false;
        this.savingDraft = false;
      }
    });
  }

  loadDraft(draft: FeedPostResponse): void {
    if (draft.id === this.draftId) return;
    if (this.dirty && !this.isEmpty() && !window.confirm('Replace what you have typed with this draft?')) return;
    this.clearErrors();
    this.media.forEach(m => m.sub?.unsubscribe());
    this.draftId = draft.id;
    this.request = {
      title: draft.title,
      content: draft.content,
      postType: draft.postType,
      communityId: draft.communityId ?? null,
      isAnonymous: draft.isAnonymous,
      mediaUrls: [],
      tagId: draft.tagId ?? null,
    };
    this.media = (draft.mediaUrls || []).map(url => storedMedia(url));
    this.scheduleEnabled = false;
    this.scheduleDate = '';
    this.onCommunityChange(this.request.communityId ?? null, draft.tagId ?? null);
    this.dirty = false;
  }

  // --- Publish ------------------------------------------------------------

  submit(): void {
    this.clearErrors();
    if (!this.validate() || !this.mediaReady()) return;
    if (this.joinTarget) {
      this.formError = `Join c/${this.joinTarget.slug} to post there, or choose another community.`;
      return;
    }

    const scheduleLabel = this.scheduleLabel;
    const body: CreatePostRequest = {
      ...this.request,
      mediaUrls: this.mediaUrls(),
      saveAsDraft: false,
      scheduledAt: scheduleLabel ? new Date(this.scheduleDate).toISOString() : undefined,
    };
    this.submitting = true;
    const send = this.draftId ? this.postService.updatePost(this.draftId, body) : this.postService.createPost(body);
    send.subscribe({
      next: (post) => {
        this.dirty = false;
        this.clearAutosave();
        if (scheduleLabel) this.toastService.showSuccess(`Scheduled for ${scheduleLabel}.`);
        this.router.navigate(['/posts', post.id]);
      },
      error: (err) => {
        this.formError = err.error?.message || 'Could not publish. Try again.';
        this.submitting = false;
      }
    });
  }

  /** Field checks before anything is sent; focuses the first problem (R-25, R-29). */
  validate(): boolean {
    const title = this.request.title.trim();
    if (!title) this.titleError = 'Add a title.';
    else if (title.length > TITLE_MAX) this.titleError = `Keep the title under ${TITLE_MAX} characters.`;
    if (!this.request.content.trim()) this.contentError = 'Write something in the body.';
    if (this.scheduleEnabled) {
      if (!this.scheduleDate) this.scheduleError = 'Choose a date and time, or untick "Schedule for later".';
      else if (new Date(this.scheduleDate).getTime() < Date.now() + 60 * 1000) this.scheduleError = 'Choose a time in the future.';
    }
    const first = this.titleError ? 'title' : this.contentError ? 'content' : this.scheduleError ? 'scheduleDate' : null;
    if (first) this.focus(first);
    return !first;
  }

  private mediaReady(): boolean {
    if (this.media.some(m => m.state === 'uploading')) {
      this.formError = 'Wait for the uploads to finish.';
      return false;
    }
    if (this.media.some(m => m.state === 'error')) {
      this.formError = 'Retry or remove the files that did not upload.';
      return false;
    }
    return true;
  }

  private mediaUrls(): string[] {
    return this.media.filter(m => m.state === 'done' && m.url).map(m => m.url!);
  }

  private clearErrors(): void {
    this.titleError = this.contentError = this.scheduleError = this.formError = '';
  }

  private focus(id: string): void {
    setTimeout(() => document.getElementById(id)?.focus());
  }

  private isEmpty(): boolean {
    return !this.request.title.trim() && !this.request.content.trim() && this.media.length === 0;
  }

  private emptyRequest(): CreatePostRequest {
    return { title: '', content: '', postType: 'GENERAL', communityId: null, isAnonymous: false, mediaUrls: [], tagId: null };
  }

  // --- Local autosave (per user; storage may be unavailable) -------------

  restore(): void {
    const saved = this.restorable;
    if (!saved) return;
    this.restorable = null;
    this.request = { ...this.emptyRequest(), ...saved.request };
    if (this.isCommunityLocked && this.lockedCommunity) this.request.communityId = this.lockedCommunity.id;
    this.draftId = saved.draftId;
    this.scheduleEnabled = saved.scheduleEnabled;
    this.scheduleDate = saved.scheduleDate;
    this.media = saved.mediaUrls.map(url => storedMedia(url));
    this.onCommunityChange(this.request.communityId ?? null, saved.request.tagId ?? null);
    this.dirty = true;
  }

  discardAutosave(): void {
    this.restorable = null;
    this.clearAutosave();
  }

  private flushAutosave(): void {
    if (this.autosaveTimer) {
      clearTimeout(this.autosaveTimer);
      this.autosaveTimer = null;
    }
    if (!this.autosaveKey || !this.dirty) return;
    if (this.isEmpty()) {
      this.clearAutosave();
      return;
    }
    const data: Autosave = {
      request: { ...this.request, mediaUrls: [] },
      draftId: this.draftId,
      scheduleEnabled: this.scheduleEnabled,
      scheduleDate: this.scheduleDate,
      mediaUrls: this.mediaUrls(),
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(this.autosaveKey, JSON.stringify(data));
    } catch { /* storage full or blocked: the guard still asks before leaving */ }
  }

  private readAutosave(): Autosave | null {
    if (!this.autosaveKey) return null;
    try {
      const raw = localStorage.getItem(this.autosaveKey);
      const saved = raw ? JSON.parse(raw) as Autosave : null;
      return saved?.request && (saved.request.title || saved.request.content) ? saved : null;
    } catch {
      return null;
    }
  }

  private clearAutosave(): void {
    if (!this.autosaveKey) return;
    try {
      localStorage.removeItem(this.autosaveKey);
    } catch { /* ignore */ }
  }
}

function storedMedia(url: string): MediaItem {
  return {
    name: url.split('/').pop() || url,
    kind: /\.(mp4|webm)(\?|$)/i.test(url) ? 'video' : 'image',
    previewUrl: url,
    file: null,
    state: 'done',
    progress: 100,
    url,
  };
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "Tue 4 Nov, 18:00" in the user's own time zone. */
export function formatSchedule(d: Date): string {
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(d).replace(',', '');
  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(d);
  return `${day}, ${time}`;
}
