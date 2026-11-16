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
import { renderMarkdown } from '../../../../core/markdown';
import { PostActionsMenuComponent } from '../../components/post-actions-menu/post-actions-menu.component';
import { PostDetailSkeletonComponent } from '../../../../shared/components/post-detail-skeleton.component';
import { PostActionBarComponent } from '../../../../shared/components/post-action-bar.component';
import { SeoService } from '../../../../core/seo.service';
import { CommunityService, CommunityResponse } from '../../../../core/community.service';

@Component({
    selector: 'app-post-detail',
    imports: [CommonModule, RouterLink, CommentListComponent, SafePipe, PostActionsMenuComponent, PostDetailSkeletonComponent, PostActionBarComponent, SentenceCasePipe],
    template: `
    <div class="post-detail-page" [class.has-context]="contextExpected">
      @if (loading) {
        <app-post-detail-skeleton></app-post-detail-skeleton>
      }
      @if (error) {
        <div class="error">{{ error }}</div>
      }

      @if (!loading && post) {
        <div class="post-article">
          <div class="post-meta">
            @if (!post.isAnonymous) {
              <a class="avatar" [routerLink]="['/u', post.authorUsername]" [attr.aria-label]="'View profile of ' + post.authorUsername">
                @if (post.authorAvatarUrl && !isImageLoaded(post.authorAvatarUrl)) {
                  <div class="skeleton skeleton-overlay"></div>
                }
                @if (post.authorAvatarUrl) {
                  <img [src]="post.authorAvatarUrl" (load)="onImageLoaded(post.authorAvatarUrl)" [attr.alt]="post.authorUsername + ' avatar'" class="avatar-img">
                }
                @if (!post.authorAvatarUrl) {
                  <span class="avatar-initials">{{ (post.authorDisplayName || '?')[0] | uppercase }}</span>
                }
              </a>
            }
            @if (post.isAnonymous) {
              <span class="avatar">
                <span class="avatar-initials avatar-anon">A</span>
              </span>
            }
            @if (!post.isAnonymous && post.authorUsername) {
              <a
                [routerLink]="['/u', post.authorUsername]"
              class="post-author">u/{{ post.authorUsername }}</a>
            }
            @if (post.isAnonymous) {
              <span class="post-author">Anonymous</span>
            }
            <span class="separator" aria-hidden="true">·</span>
            @if (!post.isEdited) {
              <span class="post-time">{{ postLabel }}</span>
            }
            @if (post.isEdited) {
              <span class="edited-badge">{{ postLabel }}</span>
            }
            <div class="post-actions-slot">
              <app-post-actions-menu
                [postId]="post.id"
                [authorId]="post.authorId"
                [authorUsername]="post.authorUsername"
                (deleteRequested)="onPostDeleted()">
              </app-post-actions-menu>
            </div>
          </div>
          @if (post.communityId) {
            <div class="post-detail-context">
              <a [routerLink]="['/c', post.communitySlug || post.communityId]" class="context-community">c/{{ post.communitySlug || post.communityName }}</a>
              @if (post.tagName) {
                <span class="context-separator"> &bull; </span>
              }
              @if (post.tagName) {
                <!-- Border only: text in the tag's own colour can fail contrast (H-02). -->
                <span class="context-tag" [style.border-color]="post.tagColor || 'var(--rule)'">
                  {{ post.tagName }}
                </span>
              }
            </div>
          }
          <h1 class="post-title">{{ post.title }}</h1>
          <div class="flair" [ngClass]="'flair--' + post.postType.toLowerCase()">
            {{ post.postType | sentenceCase }}
          </div>
          <div class="post-content" [innerHTML]="renderedContent"></div>
          @if (post.mediaUrls?.length) {
            <div class="post-media">
              @for (url of post.mediaUrls; track url) {
                @if (isImage(url)) {
                  <div class="img-wrapper post-media-wrapper">
                    @if (!isImageLoaded(url)) {
                      <div class="skeleton skeleton-overlay"></div>
                    }
                    <img [src]="url" (load)="onImageLoaded(url)" class="post-media-image" alt="post image" />
                  </div>
                }
                @if (isVideo(url)) {
                  <video [src]="url" controls class="post-media-video"></video>
                }
                @if (getYouTubeEmbedUrl(url); as embedUrl) {
                  <iframe [src]="embedUrl | safe" class="post-media-iframe" frameborder="0" allowfullscreen></iframe>
                }
                @if (!isImage(url) && !isVideo(url) && !isYouTube(url)) {
                  <a [href]="url" target="_blank" rel="noopener" class="post-media-link">{{ url }}</a>
                }
              }
            </div>
          }
          <app-post-action-bar class="detail-actions" [post]="post" [commentCount]="commentCount" (commentsClick)="goToComments()"></app-post-action-bar>
        </div>
      }

      @if (postId && post) {
        <div #commentsSection id="comments" class="comments-section">
          <app-comment-list [postId]="postId" [postAuthorId]="post.authorId" (totalCount)="commentCount = $event"></app-comment-list>
        </div>
      }

      <!-- ≥1280: the post's community beside the article, from data the page has (R-13). -->
      @if (community) {
        <aside class="context-column" aria-label="Community">
          <a class="context-card" [routerLink]="['/c', community.slug]">
            <span class="context-name">{{ community.name }}</span>
            <span class="context-slug">c/{{ community.slug }}</span>
          </a>
          @if (community.description) {
            <p class="context-description">{{ community.description }}</p>
          }
          <p class="context-meta">{{ community.memberCount }} {{ community.memberCount === 1 ? 'member' : 'members' }}</p>
        </aside>
      }
    </div>
    `,
    styles: [`
    .post-detail-page { max-width: var(--container-feed); margin: 0 auto; padding: var(--sp-xl) var(--sp-md) var(--sp-3xl); }

    .context-column { display: none; }
    /* ≥1280: the article keeps its reading width; the community sits beside it (R-13). */
    @media (min-width: 1280px) {
      .post-detail-page.has-context {
        max-width: calc(var(--container-feed) + var(--sidebar-width) + var(--sp-xl));
        display: grid;
        grid-template-columns: minmax(0, var(--container-feed)) var(--sidebar-width);
        column-gap: var(--sp-xl);
        align-items: start;
      }
      .post-detail-page.has-context > * { grid-column: 1; }
      .post-detail-page.has-context > .context-column {
        display: block;
        grid-column: 2;
        grid-row: 1 / span 3;
        position: sticky;
        top: calc(var(--header-height) + var(--safe-top) + var(--sp-lg));
        padding: var(--sp-md);
        border: 1px solid var(--rule);
        border-radius: var(--r-soft);
        overflow-wrap: anywhere;
      }
    }
    .context-card { display: flex; flex-direction: column; gap: var(--sp-xs); color: var(--ink); text-decoration: none; }
    .context-card:hover .context-name { text-decoration: underline; }
    .context-name { font-weight: 700; font-size: var(--fs-base); }
    .context-slug, .context-meta { color: var(--muted); font-size: var(--fs-sm); }
    .context-description { margin: var(--sp-sm) 0; font-size: var(--fs-sm); color: var(--ink); line-height: 1.5; }
    .context-meta { margin: 0; }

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
    .context-tag { font-size: var(--fs-label); color: var(--muted); padding: var(--sp-xs) var(--sp-sm); border: 1px solid; border-radius: var(--r-soft); font-weight: 600; }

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

    .detail-actions { margin-top: var(--sp-lg); }

    @media (max-width: 767px) {
      .post-detail-page { padding: var(--sp-lg) var(--sp-md) calc(3rem + var(--tabbar-height)); }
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
        bottom: calc(var(--tabbar-height) + var(--safe-bottom));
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
    private seoService: SeoService,
    private communityService: CommunityService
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
          this.loadContext(post);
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



  /** The post's community, for the context column; fetched only where the column shows. */
  community: CommunityResponse | null = null;
  /**
   * The column's space is held from the moment the post names a community, so the
   * article does not jump sideways when the community arrives (H-02: CLS 0.066).
   */
  contextExpected = false;

  private loadContext(post: PostResponse): void {
    this.community = null;
    const wide = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1280px)').matches;
    this.contextExpected = !!(wide && post.communityId);
    if (!this.contextExpected || !post.communityId) return;
    const lookup = post.communitySlug
      ? this.communityService.getBySlug(post.communitySlug)
      : this.communityService.getById(post.communityId);
    lookup.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: c => this.community = c,
      error: () => { this.community = null; this.contextExpected = false; }
    });
  }

  @ViewChild('commentsSection') commentsSectionRef!: ElementRef;

  goToComments(): void {
    this.commentsSectionRef?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  get renderedContent(): string {
    return renderMarkdown(this.post?.content || '');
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

