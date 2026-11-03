import { Component, OnInit, ViewChild, ElementRef, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PostService, PostResponse } from '../../../../core/post.service';
import { SentenceCasePipe } from '../../../../core/sentence-case.pipe';
import { AuthService } from '../../../../core/auth.service';
import { timeAgo } from '../../../../core/time-ago';
import { SafePipe } from '../../../../core/safe.pipe';
import { CommentListComponent } from '../../../comment/comment-list/comment-list.component';
import { ToastService } from '../../../../core/toast.service';
import { marked } from 'marked';
import { PostActionsMenuComponent } from '../../components/post-actions-menu/post-actions-menu.component';
import { PostDetailSkeletonComponent } from '../../../../shared/components/post-detail-skeleton.component';
import { PostActionBarComponent } from '../../../../shared/components/post-action-bar.component';
import { SeoService } from '../../../../core/seo.service';

@Component({
  selector: 'app-post-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, CommentListComponent, SafePipe, PostActionsMenuComponent, PostDetailSkeletonComponent, PostActionBarComponent, SentenceCasePipe],
  template: `
    <div class="post-detail-page">
      <app-post-detail-skeleton *ngIf="loading"></app-post-detail-skeleton>
      <div *ngIf="error" class="error">{{ error }}</div>

      <div class="post-article" *ngIf="!loading && post">
        <div class="post-meta">
          <a class="avatar" *ngIf="!post.isAnonymous" [routerLink]="['/u', post.authorUsername]" [attr.aria-label]="'View profile of ' + post.authorUsername">
            <div class="skeleton skeleton-overlay" *ngIf="post.authorAvatarUrl && !isImageLoaded(post.authorAvatarUrl)"></div>
            <img *ngIf="post.authorAvatarUrl" [src]="post.authorAvatarUrl" (load)="onImageLoaded(post.authorAvatarUrl)" [attr.alt]="post.authorUsername + ' avatar'" class="avatar-img">
            <span *ngIf="!post.authorAvatarUrl" class="avatar-initials">{{ (post.authorDisplayName || '?')[0] | uppercase }}</span>
          </a>
          <span class="avatar" *ngIf="post.isAnonymous">
            <span class="avatar-initials avatar-anon">A</span>
          </span>
          <a *ngIf="!post.isAnonymous && post.authorUsername"
             [routerLink]="['/u', post.authorUsername]"
             class="post-author">u/{{ post.authorUsername }}</a>
          <span *ngIf="post.isAnonymous" class="post-author">Anonymous</span>
          <span class="separator" aria-hidden="true">·</span>
          <span class="post-time" *ngIf="!post.isEdited">{{ postLabel }}</span>
          <span class="edited-badge" *ngIf="post.isEdited">{{ postLabel }}</span>
          
          <div class="post-actions-slot">
              <app-post-actions-menu
                [postId]="post.id"
                [authorId]="post.authorId"
                [authorUsername]="post.authorUsername"
                (deleteRequested)="onPostDeleted()">
              </app-post-actions-menu>
          </div>
        </div>
        
        <div class="post-detail-context" *ngIf="post.communityId">
          <a [routerLink]="['/c', post.communitySlug || post.communityId]" class="context-community">c/{{ post.communitySlug || post.communityName }}</a>
          <span class="context-separator" *ngIf="post.tagName"> &bull; </span>
          <span class="context-tag" *ngIf="post.tagName" 
                [style.color]="post.tagColor || 'var(--muted)'"
                [style.border-color]="post.tagColor || 'var(--rule)'">
            {{ post.tagName }}
          </span>
        </div>

        <h1 class="post-title">{{ post.title }}</h1>
        <div class="flair" [ngClass]="'flair--' + post.postType.toLowerCase()">
          {{ post.postType | sentenceCase }}
        </div>
        
        <div class="post-content" [innerHTML]="renderedContent"></div>

        <div class="post-media" *ngIf="post.mediaUrls?.length">
          <ng-container *ngFor="let url of post.mediaUrls">
            <div *ngIf="isImage(url)" class="img-wrapper post-media-wrapper">
              <div class="skeleton skeleton-overlay" *ngIf="!isImageLoaded(url)"></div>
              <img [src]="url" (load)="onImageLoaded(url)" class="post-media-image" alt="post image" />
            </div>
            <video *ngIf="isVideo(url)" [src]="url" controls class="post-media-video"></video>
            <ng-container *ngIf="getYouTubeEmbedUrl(url) as embedUrl">
              <iframe [src]="embedUrl | safe" class="post-media-iframe" frameborder="0" allowfullscreen></iframe>
            </ng-container>
            <a *ngIf="!isImage(url) && !isVideo(url) && !isYouTube(url)" [href]="url" target="_blank" rel="noopener" class="post-media-link">{{ url }}</a>
          </ng-container>
        </div>
        <app-post-action-bar class="detail-actions" [post]="post" [commentCount]="commentCount" (commentsClick)="goToComments()"></app-post-action-bar>
      </div>

      <div class="comments-divider" *ngIf="!loading && post"></div>

      <div #commentsSection id="comments" class="comments-section" *ngIf="postId && post">
        <app-comment-list [postId]="postId" [postAuthorId]="post.authorId" (totalCount)="commentCount = $event"></app-comment-list>
      </div>
    </div>
  `,
  styles: [`
    .post-detail-page { max-width: var(--container-feed); margin: 0 auto; padding: var(--sp-xl) var(--sp-md) var(--sp-3xl); }
    
    .back-link { color: var(--ink); text-decoration: none; font-size: var(--fs-label); font-weight: 600; display: inline-block; margin-bottom: var(--sp-xl); border-bottom: 1px solid var(--ink); padding-bottom: 2px; }
    .back-link:hover { opacity: 0.7; }
    
    .loading, .error { text-align: center; padding: var(--sp-2xl) 0; font-size: var(--fs-base); color: var(--muted); }
    .error { color: var(--danger); }
    
    .post-article { padding: 0; }
    
    .post-meta { display: flex; align-items: center; flex-wrap: wrap; gap: var(--sp-sm); font-size: var(--fs-sm); color: var(--muted); margin-bottom: var(--sp-md); font-weight: 500; }
    
    .avatar { display: inline-flex; flex-shrink: 0; position: relative; }
    .avatar-img, .avatar-initials { height: 40px; width: 40px; }
    .avatar-initials { font-size: var(--fs-base); }
    .avatar-anon { background: var(--rule); color: var(--muted); }
    
    .post-author { font-weight: 700; color: var(--ink); text-decoration: none; }
    .post-author:hover { opacity: 0.8; }
    .post-community { color: var(--ink); font-weight: 700; text-decoration: none; }
    .post-community:hover { text-decoration: underline; }
    .separator { opacity: 0.3; }
    
    .post-detail-context { display: flex; align-items: center; gap: var(--sp-sm); font-size: var(--fs-label); font-weight: 600; margin-bottom: var(--sp-sm); }
    .context-community { color: var(--signal); text-decoration: none; }
    .context-community:hover { text-decoration: underline; }
    .context-separator { color: var(--muted); opacity: 0.5; }
    .context-tag { font-size: var(--fs-label); padding: var(--sp-xs) var(--sp-sm); border: 1px solid; border-radius: var(--r-soft); font-weight: 600; }

    .post-title {
      margin: 0 0 var(--sp-md);
      font-family: var(--font-read);
      font-weight: 600;
      color: var(--ink);
      line-height: 1.15;
      letter-spacing: -0.01em;
      font-size: var(--fs-3xl);

      @media (max-width: 767px) {
        font-size: var(--fs-2xl);
      }
    }
    
    .edited-badge {
      display: inline-block;
      padding: 2px var(--sp-sm);
      border-radius: var(--r-soft);
      background-color: var(--hover);
      color: var(--muted);
      font-size: var(--fs-xs);
      font-weight: 500;
    }
    
    .flair { margin-bottom: var(--sp-xl); }
    
    .post-content { color: var(--ink); font-family: var(--font-read); font-size: var(--fs-lg); line-height: var(--lh-read); font-weight: 400; max-width: var(--measure); margin-bottom: var(--sp-2xl); }

    .post-media { display: flex; flex-direction: column; gap: var(--sp-md); margin-bottom: var(--sp-2xl); }
    .post-media-wrapper {
      border-radius: var(--r-soft);
      display: inline-block;
    }
    .post-media-image { display: block; }
    .post-media img,
    .post-media video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .post-media-iframe { width: 100%; height: 400px; border: 1px solid var(--rule); }
    .post-media-link { color: var(--signal); font-size: var(--fs-sm); word-break: break-all; text-decoration: underline; font-weight: 500; }

    .comments-divider { height: 4px; background-color: var(--ink); margin: var(--sp-3xl) 0 var(--sp-xl); width: 40px; }

    .detail-actions { margin-top: var(--sp-lg); }

    @media (max-width: 767px) {
      .post-detail-page { padding: var(--sp-lg) var(--sp-md) calc(3rem + 56px); }
      .post-media-iframe { aspect-ratio: 16/9; height: auto; }

      .avatar-img, .avatar-initials { height: 28px; width: 28px; font-size: var(--fs-xs); }
      .post-meta { font-size: var(--fs-xs); gap: var(--sp-xs); }

      .post-media {
        flex-direction: row;
        overflow-x: auto;
        scroll-snap-type: x mandatory;
        -webkit-overflow-scrolling: touch;
        gap: var(--sp-sm);
        margin: 0 calc(var(--sp-md) * -1);
        padding: 0 var(--sp-md);
      }
      .post-media > .img-wrapper,
      .post-media > img,
      .post-media > video,
      .post-media > iframe,
      .post-media > a {
        width: 85vw;
        scroll-snap-align: start;
        flex-shrink: 0;
      }

      .detail-actions {
        position: sticky;
        bottom: calc(56px + var(--safe-bottom));
        z-index: 100;
        background: var(--paper);
        padding: 0 var(--sp-md) var(--sp-sm);
        margin: var(--sp-lg) calc(var(--sp-md) * -1) 0;
      }
    }
  `]
})
export class PostDetailComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  post: PostResponse | null = null;
  postId: string | null = null;
  loading = false;
  error = '';
  loadedImages = new Set<string>();

  onImageLoaded(url: string): void {
    this.loadedImages.add(url);
  }

  isImageLoaded(url: string): boolean {
    return this.loadedImages.has(url);
  }
  isLoggedIn = false;
  commentCount = 0;
  isEdited = false;
  postLabel = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private postService: PostService,
    private authService: AuthService,
    private toastService: ToastService,
    private seoService: SeoService
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(user => {
        this.isLoggedIn = user !== null;
      });

    this.authService.checkAuth()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();

    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        const id = params.get('id');
        if (id) {
          this.loadPost(id);
        }
      });
  }

  loadPost(id: string): void {
    this.postId = id;
    this.post = null;
    this.error = '';
    this.loading = true;
    this.postService.getPost(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (post) => {
          this.post = post;
          this.loading = false;
          this.isEdited = new Date(post.updatedAt).getTime() - new Date(post.createdAt).getTime() > 1000;
          const ts = this.isEdited ? post.updatedAt : post.createdAt;
          const prefix = this.isEdited ? 'Edited ' : '';
          this.postLabel = prefix + timeAgo(ts);
          
          this.post.upvoteCount = this.post.upvoteCount || 0;
          this.post.downvoteCount = this.post.downvoteCount || 0;
          this.post.userVote = this.post.userVote || 0;

          const desc = post.content.length > 150 ? post.content.substring(0, 150).trim() + '...' : post.content;
          this.seoService.updateMeta(`${post.title} | Vayam`, desc);
          if (this.route.snapshot.fragment === 'comments') setTimeout(() => this.goToComments());
        },
        error: (err) => {
          this.loading = false;
          this.error = err.status === 404 ? 'Post not found.' : 'Could not load post.';
        }
      });
  }



  @ViewChild('commentsSection') commentsSectionRef!: ElementRef;

  goToComments(): void {
    this.commentsSectionRef?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  get renderedContent(): string {
    return marked.parse(this.post?.content || '', { breaks: true }) as string;
  }

  isImage(url: string): boolean {
    return /\.(jpg|jpeg|png|gif|webp)(\?|$)/i.test(url);
  }

  isVideo(url: string): boolean {
    return /\.(mp4|webm)(\?|$)/i.test(url);
  }

  private extractYouTubeId(url: string): string | null {
    const patterns = [
      /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
      /youtu\.be\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/live\/([a-zA-Z0-9_-]{11})/,
    ];
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) return match[1];
    }
    return null;
  }

  isYouTube(url: string): boolean {
    return this.extractYouTubeId(url) !== null;
  }

  getYouTubeEmbedUrl(url: string): string | null {
    const id = this.extractYouTubeId(url);
    return id ? `https://www.youtube.com/embed/${id}` : null;
  }

  onPostDeleted(): void {
    if (this.postId) {
      const idToDelete = this.postId;
      this.router.navigate(['/feed']);
      this.toastService.showUndo('Post removed.', () => {}, () => {
        this.postService.deletePost(idToDelete).subscribe();
      });
    }
  }
}

