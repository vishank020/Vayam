import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PostService, PostResponse, CreatePostRequest } from '../../../../core/post.service';
import { CommunityService, CommunityResponse } from '../../../../core/community.service';
import { MarkdownEditorComponent } from '../../../shared/markdown-editor/markdown-editor.component';
import { PostDetailSkeletonComponent } from '../../../../shared/components/post-detail-skeleton.component';
import { SeoService } from '../../../../core/seo.service';

@Component({
  selector: 'app-edit-post',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MarkdownEditorComponent, PostDetailSkeletonComponent],
  template: `
    <div class="edit-post-page">
      <a [routerLink]="['/posts', postId]" class="back-link">&larr; Back to Post</a>

      <app-post-detail-skeleton *ngIf="loading"></app-post-detail-skeleton>
      <div *ngIf="notFound" class="error">Post not found.</div>

      <div class="form-card" *ngIf="!loading && !notFound">
        <h1>Edit Post</h1>
        <form (ngSubmit)="submit()" #editForm="ngForm">
          <div class="form-group">
            <label for="title">Title</label>
            <input id="title" name="title" [(ngModel)]="request.title" required #title="ngModel" />
            <div class="error-hint" *ngIf="title.invalid && title.touched">Title is required</div>
          </div>

          <div class="form-group">
            <label for="content">Content</label>
            <app-markdown-editor [(value)]="request.content" [rows]="6"></app-markdown-editor>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="postType">Type</label>
              <select id="postType" name="postType" [(ngModel)]="request.postType">
                <option value="GENERAL">General</option>
                <option value="ACHIEVEMENT">Achievement</option>
                <option value="PROJECT">Project</option>
                <option value="JOB">Job</option>
              </select>
            </div>
          </div>

          <div class="form-group checkbox-group" *ngIf="isDraft; else identityLocked">
            <label class="checkbox-label">
              <input type="checkbox" name="isAnonymous" [(ngModel)]="request.isAnonymous" />
              <span>Post anonymously</span>
            </label>
          </div>
          <ng-template #identityLocked>
            <div class="form-group identity-locked" role="note">
              <strong>{{ request.isAnonymous ? 'Posted anonymously' : 'Posted as you' }}</strong>
              <span>This can't change once a post is published.</span>
            </div>
          </ng-template>

          <button type="submit" class="btn-submit" [disabled]="editForm.invalid || submitting">
            {{ submitting ? 'Saving...' : 'Save Changes' }}
          </button>
          <div class="error-message" *ngIf="error">{{ error }}</div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .edit-post-page {
      max-width: var(--container-feed);
      margin: 0 auto;
      padding: var(--sp-lg) var(--sp-md);
    }
    .back-link {
      color: var(--signal);
      text-decoration: none;
      font-size: var(--fs-sm);
      font-weight: 500;
      display: inline-block;
      margin-bottom: var(--sp-md);
    }
    .back-link:hover { text-decoration: underline; }
    .error {
      text-align: center;
      padding: var(--sp-2xl) 0;
      color: var(--danger);
      font-size: var(--fs-base);
    }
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
    .form-row .form-group { flex: 1; }
    .checkbox-group { margin-top: var(--sp-sm); }
    .checkbox-label {
      display: flex !important;
      align-items: center;
      gap: var(--sp-sm);
      cursor: pointer;
      font-weight: 400 !important;
    }
    .checkbox-label input { width: auto; }
    .identity-locked { display: flex; flex-direction: column; gap: var(--sp-xs); margin-top: var(--sp-sm); font-size: var(--fs-sm); color: var(--muted); }
    .identity-locked strong { color: var(--ink); font-weight: 600; }
    .error-hint {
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
    }
    .btn-submit:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .btn-submit:hover:not(:disabled) { background: var(--signal-strong); }
    .error-message {
      color: var(--danger);
      margin-top: var(--sp-md);
      font-size: var(--fs-sm);
    }
    @media (max-width: 767px) {
      .edit-post-page { padding: var(--sp-md); }
      .form-card { padding: var(--sp-md); }
    }
  `]
})
export class EditPostComponent implements OnInit {
  postId: string | null = null;
  request: CreatePostRequest = {
    title: '',
    content: '',
    postType: 'GENERAL',
    communityId: null,
    isAnonymous: false
  };
  loading = false;
  notFound = false;
  submitting = false;
  error = '';
  /** A-20: only a draft may switch between signed and anonymous. */
  isDraft = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private postService: PostService,
    private seoService: SeoService
  ) {}

  ngOnInit(): void {
    this.postId = this.route.snapshot.paramMap.get('id');
    if (this.postId) {
      this.loadPost();
    }
  }

  loadPost(): void {
    this.loading = true;
    this.postService.getPost(this.postId!).subscribe({
      next: (post) => {
        this.request.title = post.title;
        this.request.content = post.content;
        this.request.postType = post.postType;
        this.request.communityId = post.communityId;
        this.request.isAnonymous = post.isAnonymous;
        this.isDraft = post.status === 'DRAFT';
        this.loading = false;
        this.seoService.updateMeta(`Edit: ${post.title} | Vayam`, `Editing post "${post.title}" on Vayam.`);
      },
      error: () => {
        this.loading = false;
        this.notFound = true;
      }
    });
  }

  submit(): void {
    if (!this.request.title.trim() || !this.request.content.trim()) return;
    this.submitting = true;
    this.error = '';
    this.postService.updatePost(this.postId!, this.request).subscribe({
      next: (post) => this.router.navigate(['/posts', post.id]),
      error: () => {
        this.error = 'Failed to update post.';
        this.submitting = false;
      }
    });
  }
}
