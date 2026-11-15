import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { UserService, UserResponse } from '../../../../core/user.service';
import { SentenceCasePipe } from '../../../../core/sentence-case.pipe';
import { AuthService } from '../../../../core/auth.service';
import { FollowService } from '../../../../core/follow.service';
import { PostService, FeedPostResponse } from '../../../../core/post.service';
import { CommentService, CommentResponse } from '../../../../core/comment.service';
import { ProjectListComponent } from '../../../project/components/project-list/project-list.component';
import { PostCardComponent } from '../../../../shared/components/post-card.component';
import { ToastService } from '../../../../core/toast.service';
import { timeAgo } from '../../../../core/time-ago';
import { AnonymousBrowsingService } from '../../../../core/anonymous-browsing.service';
import { DmService } from '../../../../core/dm.service';
import { SeoService } from '../../../../core/seo.service';
import { ProfileSkeletonComponent } from '../../../../shared/components/profile-skeleton.component';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';

@Component({
    selector: 'app-profile-view',
    imports: [CommonModule, FormsModule, RouterLink, ProjectListComponent, PostCardComponent, ProfileSkeletonComponent, PostSkeletonComponent, SentenceCasePipe],
    template: `
    @if (!profile && !error && !isBlocked) {
      <app-profile-skeleton></app-profile-skeleton>
    }
    @if (profile && !isBlocked) {
      <div class="profile-container">
        <div class="profile-header-card">
          <div class="cover-container img-wrapper">
            @if (profile.coverUrl) {
              @if (!isImageLoaded(profile.coverUrl)) {
                <div class="skeleton skeleton-overlay"></div>
              }
              <img [src]="profile.coverUrl" (load)="onImageLoaded(profile.coverUrl)" class="cover-image" alt="Cover" />
            } @else {
              <div class="cover-placeholder"></div>
            }
          </div>
          <div class="profile-header-top">
            <div class="avatar-container img-wrapper">
              @if (profile.avatarUrl && !isImageLoaded(profile.avatarUrl)) {
                <div class="skeleton skeleton-overlay"></div>
              }
              @if (profile.avatarUrl) {
                <img
                  [src]="profile.avatarUrl" (load)="onImageLoaded(profile.avatarUrl)" alt="Avatar" class="avatar-image" />
              } @else {
                <div class="avatar-fallback">{{ initials }}</div>
              }
            </div>
            <!-- Guests get one sign-in link, not Follow and Message that bounce to the login wall (R-10). -->
            @if (!isOwnProfile && !currentUser) {
              <div class="profile-actions">
                <a class="btn-secondary guest-prompt" routerLink="/login" [queryParams]="{ redirectUrl: '/u/' + profile.username }">Sign in to follow or message</a>
              </div>
            }
            @if (!isOwnProfile && currentUser) {
              <div class="profile-actions">
                @if (!profile.isFollowing) {
                  <button class="btn-primary" (click)="follow()">Follow</button>
                }
                @if (profile.isFollowing) {
                  <button class="btn-secondary unfollow" (click)="unfollow()">Unfollow</button>
                }
                <button class="btn-secondary" (click)="message()" [disabled]="messageLoading">Message</button>
                <div class="dropdown-wrapper">
                  @if (currentUser && currentUser.id !== profile.id) {
                    <div class="dropdown" #dropdown>
                      <button class="btn-secondary" (click)="toggleDropdown()">&#x22EE;</button>
                      @if (showDropdown) {
                        <div class="dropdown-menu">
                          <button class="dropdown-item" (click)="copyLink()">Copy link</button>
                          <button class="dropdown-item" (click)="toggleMute()">{{ profile.isMuted ? 'Unmute user' : 'Mute user' }}</button>
                          <button class="dropdown-item text-danger" (click)="block()">Block user</button>
                          <button class="dropdown-item text-danger" (click)="openReport()">Report user</button>
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
            }
          </div>
          <div class="profile-info">
            <h1 class="display-name">{{ profile.displayName || profile.username }}</h1>
            <p class="username">u/{{ profile.username }}</p>
            <div class="badges">
              <span class="role-badge">{{ profile.role | sentenceCase }}</span>
            </div>
            @if (profile.bio) {
              <p class="bio">{{ profile.bio }}</p>
            }
            <div class="metadata-row">
              @if (profile.location) {
                <div class="meta-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  <span>{{ profile.location }}</span>
                </div>
              }
              @if (profile.website) {
                <div class="meta-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
                  <a [href]="profile.website" target="_blank">{{ profile.website }}</a>
                </div>
              }
              <div class="meta-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                <span>Joined {{ profile.createdAt | date:'MMMM yyyy' }}</span>
              </div>
            </div>
            <div class="follow-stats">
              <div class="stat"><strong>{{ profile.followingCount }}</strong> <span>Following</span></div>
              <div class="stat"><strong>{{ profile.followerCount }}</strong> <span>Followers</span></div>
              <div class="stat"><strong>{{ profile.postCount || 0 }}</strong> <span>Posts</span></div>
              <div class="stat"><strong>{{ profile.commentCount || 0 }}</strong> <span>Comments</span></div>
            </div>
          </div>
        </div>
        @if (showReport) {
          <div class="report-form">
            <h3>Report {{ profile.username }}</h3>
            <textarea [(ngModel)]="reportReason" placeholder="Why are you reporting this user?" rows="3"></textarea>
            <div class="report-actions">
              <button class="btn-secondary" (click)="showReport = false; reportReason = ''">Cancel</button>
              <button class="btn-primary danger" (click)="report()" [disabled]="!reportReason.trim()">Send report</button>
            </div>
          </div>
        }
        @if (reportSuccess) {
          <div class="report-success">
            <p>Report submitted. Thank you.</p>
          </div>
        }
        <div class="activity-section">
          <div class="tabs">
            <button [class.active]="activeTab === 'posts'" (click)="setTab('posts')">Posts</button>
            <button [class.active]="activeTab === 'comments'" (click)="setTab('comments')">Comments</button>
            <button [class.active]="activeTab === 'projects'" (click)="setTab('projects')">Projects</button>
          </div>
          <div class="tab-content">
            @switch (activeTab) {
              @case ('posts') {
                <div>
                  @if (loadingTab) {
                    <app-post-skeleton [count]="3"></app-post-skeleton>
                  }
                  @if (!loadingTab && tabPosts.length === 0) {
                    <div class="empty-state">
                      <p>No public posts available.</p>
                    </div>
                  }
                  @if (!loadingTab && tabPosts.length > 0) {
                    <div class="post-list">
                      @for (post of tabPosts; track trackPostById($index, post)) {
                        <app-post-card
                          [post]="post"
                          (deleteRequested)="onPostDeleted(post)"
                          (hidden)="onPostHidden(post)">
                        </app-post-card>
                      }
                      @if (page < totalPages - 1) {
                        <div class="show-more">
                          <button type="button" (click)="showMore()" [disabled]="loadingMore">{{ loadingMore ? 'Loading…' : 'Show more' }}</button>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
              @case ('comments') {
                <div>
                  @if (loadingTab) {
                    <app-post-skeleton [count]="3"></app-post-skeleton>
                  }
                  @if (!loadingTab && tabComments.length === 0) {
                    <div class="empty-state">
                      <p>No comments found.</p>
                    </div>
                  }
                  @if (!loadingTab && tabComments.length > 0) {
                    <div class="comment-list">
                      @for (comment of tabComments; track comment) {
                        <div class="comment-card">
                          <div class="comment-header">
                            <a [routerLink]="['/posts', comment.postId]" class="post-link">
                              Commented on post {{ comment.postId.split('-')[0] }}...
                            </a>
                            <span class="comment-date">{{ timeAgo(comment.createdAt) }}</span>
                          </div>
                          <div class="comment-body">
                            {{ comment.content }}
                          </div>
                        </div>
                      }
                      @if (page < totalPages - 1) {
                        <div class="show-more">
                          <button type="button" (click)="showMore()" [disabled]="loadingMore">{{ loadingMore ? 'Loading…' : 'Show more' }}</button>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
              @case ('projects') {
                <div>
                  <app-project-list [userId]="profile.id" [editable]="false"></app-project-list>
                </div>
              }
            }
          </div>
        </div>
      </div>
    }

    @if (profile && isBlocked) {
      <div class="blocked-overlay">
        <div class="profile-header-card text-center blocked-card">
          <h3>User blocked</h3>
          <p>You cannot view this user's profile.</p>
          <button class="btn-primary danger" (click)="unblock()">Unblock user</button>
        </div>
      </div>
    }

    @if (error) {
      <div class="error-container">
        <div class="profile-header-card text-center">
          <h3>{{ error }}</h3>
          <a routerLink="/feed" class="btn-secondary btn-back">Back to feed</a>
        </div>
      </div>
    }
    `,
    styles: [`
    .profile-container { max-width: var(--container-wide); margin: 0 auto; padding: var(--sp-xl) var(--sp-md); }

    .profile-header-card { background: var(--surface); border: 1px solid var(--rule); border-radius: var(--r-soft); margin-bottom: var(--sp-xl); overflow: hidden; }

    .cover-container { position: relative; width: 100%; height: 200px; background: var(--hover); }
    .cover-image { width: 100%; height: 100%; object-fit: cover; }
    .cover-placeholder { width: 100%; height: 100%; background: var(--hover); }

    .profile-header-top { display: flex; justify-content: space-between; align-items: flex-start; padding: 0 var(--sp-xl); margin-top: -70px; margin-bottom: var(--sp-lg); position: relative; z-index: 1; }

    .avatar-container { position: relative; width: 140px; height: 140px; border-radius: var(--r-round); }
    .avatar-image { width: 140px; height: 140px; border-radius: var(--r-round); object-fit: cover; border: 4px solid var(--surface); }
    .avatar-fallback { width: 140px; height: 140px; border-radius: var(--r-round); background: var(--ink); color: var(--paper); display: flex; align-items: center; justify-content: center; font-size: var(--fs-4xl); font-weight: 800; border: 4px solid var(--surface); }

    .profile-actions { display: flex; gap: var(--sp-sm); align-items: center; }
    button.btn-primary { background: var(--signal) !important; color: var(--on-signal) !important; border: 1px solid var(--signal) !important; padding: var(--sp-sm) var(--sp-md); border-radius: var(--r-soft); font-weight: 600; font-size: var(--fs-label); cursor: pointer; transition: opacity 0.2s; }
    button.btn-primary:hover { opacity: 0.8; }
    button.btn-primary.danger { background: var(--danger) !important; border-color: var(--danger); }

    .btn-secondary,
    button.btn-secondary { background: transparent !important; color: var(--ink) !important; border: 1px solid var(--rule) !important; padding: var(--sp-sm) var(--sp-md); border-radius: var(--r-soft); font-weight: 600; font-size: var(--fs-label); cursor: pointer; transition: background 0.2s; }
    .guest-prompt { display: inline-flex; align-items: center; min-height: 44px; padding: 0 var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-soft); color: var(--ink); font-weight: 600; font-size: var(--fs-label); text-decoration: none; }
    .guest-prompt:hover { border-color: var(--ink); }
    .btn-secondary:hover,
    button.btn-secondary:hover { background: var(--hover); }
    .btn-secondary.unfollow,
    button.btn-secondary.unfollow { color: var(--danger); border-color: var(--danger); }
    .btn-secondary.unfollow:hover,
    button.btn-secondary.unfollow:hover { background: var(--danger); color: var(--on-danger); }

    .btn-icon { background: transparent; color: var(--muted); border: 1px solid var(--rule); padding: var(--sp-sm); border-radius: var(--r-soft); cursor: pointer; transition: background-color 0.2s, color 0.2s, border-color 0.2s, opacity 0.2s; display: flex; align-items: center; justify-content: center; }
    .btn-icon:hover { color: var(--ink); background: var(--hover); }

    .dropdown-wrapper { position: relative; }
    .dropdown { position: relative; display: inline-block; }
    .blocked-card { margin-top: var(--sp-xl); }
    .btn-back {
      display: inline-block;
      margin-top: var(--sp-md);
      text-decoration: none;
    }
    .dropdown-menu { position: absolute; right: 0; top: 100%; margin-top: var(--sp-sm); background: var(--surface); border: 1px solid var(--rule); border-radius: var(--r-soft); box-shadow: var(--shadow-overlay); width: 160px; z-index: 100; overflow: hidden; }
    .dropdown-item { width: 100%; text-align: left; background: none; border: none; padding: var(--sp-md); font-size: var(--fs-sm); font-weight: 600; cursor: pointer; transition: background 0.2s; }
    .dropdown-item:hover { background: var(--hover); }
    .dropdown-item.text-danger { color: var(--danger); }

    .profile-info { padding: 0 var(--sp-xl) var(--sp-xl); }
    .display-name { font-size: var(--fs-2xl); font-weight: 800; margin: 0; color: var(--ink); }
    .profile-info .username { margin: 0 0 var(--sp-md); font-size: var(--fs-base); color: var(--muted); }

    .badges { margin-bottom: var(--sp-md); }
    .role-badge { display: inline-flex; background: var(--hover); color: var(--ink); padding: var(--sp-xs) var(--sp-sm); border-radius: var(--r-soft); font-size: var(--fs-label); font-weight: 600; border: 1px solid var(--rule); }

    .bio { margin: 0 0 var(--sp-lg); font-size: var(--fs-base); line-height: 1.6; color: var(--ink); white-space: pre-wrap; }

    .metadata-row { display: flex; flex-wrap: wrap; gap: var(--sp-lg); margin-bottom: var(--sp-lg); }
    .meta-item { display: flex; align-items: center; gap: var(--sp-sm); color: var(--muted); font-size: var(--fs-sm); }
    .meta-item a { color: var(--ink); text-decoration: none; font-weight: 500; }
    .meta-item a:hover { text-decoration: underline; }

    .follow-stats { display: flex; gap: var(--sp-lg); }
    .stat { display: flex; align-items: baseline; gap: var(--sp-sm); font-size: var(--fs-base); }
    .stat strong { color: var(--ink); font-weight: 800; font-size: var(--fs-lg); }
    .stat span { color: var(--muted); }

    .activity-section { margin-top: var(--sp-xl); }
    .tabs { display: flex; gap: var(--sp-xl); border-bottom: 1px solid var(--rule); margin-bottom: var(--sp-lg); }
    .tabs button { background: none; border: none; padding: 0 0 var(--sp-md); color: var(--muted); font-weight: 600; font-size: var(--fs-base); cursor: pointer; position: relative; }
    .tabs button:hover { color: var(--ink); }
    .tabs button.active { color: var(--ink); }
    .tabs button.active::after { content: ''; position: absolute; bottom: -1px; left: 0; width: 100%; height: 2px; background: var(--ink); }

    .empty-state { text-align: center; padding: var(--sp-3xl) 0; color: var(--muted); border: 1px dashed var(--rule); border-radius: var(--r-soft); }

    .comment-list { display: flex; flex-direction: column; gap: var(--sp-md); }
    .comment-card { background: var(--paper); border: 1px solid var(--rule); border-radius: var(--r-soft); padding: var(--sp-lg); }
    .comment-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--sp-md); }
    .post-link { font-weight: 600; color: var(--signal); text-decoration: none; }
    .post-link:hover { text-decoration: underline; }
    .comment-date { font-size: var(--fs-sm); color: var(--muted); }
    .comment-body { color: var(--ink); font-size: var(--fs-base); line-height: 1.5; }

    .post-list { display: flex; flex-direction: column; }

    @media (max-width: 767px) {
      /* One gutter: the header runs edge to edge (R-09). Name and handle come before the
         actions, which sit side by side (R-10): the two wrappers dissolve into one column. */
      .profile-container { padding: 0; }
      .profile-header-card {
        margin: 0 calc(-1 * var(--sp-md)) var(--sp-lg);
        border-left: none; border-right: none; border-radius: var(--r-flat);
        display: flex; flex-direction: column; align-items: center; text-align: center;
        padding-bottom: var(--sp-lg);
      }
      .profile-header-top, .profile-info { display: contents; }
      .cover-container { order: 0; align-self: stretch; }
      .avatar-container { order: 1; margin-top: -36px; }
      .profile-info > * { order: 5; padding-inline: var(--sp-md); box-sizing: border-box; max-width: 100%; }
      .profile-info > .display-name { order: 2; margin-top: var(--sp-sm); }
      .profile-info > .username { order: 3; margin-bottom: var(--sp-sm); }
      .profile-header-top > .profile-actions { order: 4; margin-bottom: var(--sp-md); }
      .cover-container { height: 120px; }
      .profile-header-top {
        flex-direction: column;
        align-items: center;
        padding: 0 var(--sp-md);
        margin-top: -36px;
        margin-bottom: 0;
      }
      .avatar-container { width: 72px; height: 72px; }
      .avatar-image { width: 72px; height: 72px; border: 3px solid var(--paper); }
      .avatar-fallback { width: 72px; height: 72px; font-size: var(--fs-xl); border: 3px solid var(--paper); }

      .profile-actions { flex-direction: row; justify-content: center; gap: var(--sp-sm); padding: 0 var(--sp-md); }
      .profile-actions > button { min-height: 44px; min-width: 120px; justify-content: center; }

      .display-name { font-size: var(--fs-xl); }
      .metadata-row { justify-content: center; gap: var(--sp-md); }

      .follow-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; justify-items: center; }
      .stat { flex-direction: column; align-items: center; gap: var(--sp-xs); }
      .stat span { font-size: var(--fs-xs); }

      .tabs { gap: 0; overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; -ms-overflow-style: none; }
      .tabs::-webkit-scrollbar { display: none; }
      .tabs button { min-width: 80px; font-size: var(--fs-sm); white-space: nowrap; padding-bottom: var(--sp-md); }


    }
    @media (min-width: 768px) and (max-width: 1023px) {
      .profile-container { padding: var(--sp-lg) var(--sp-md); }
    }


    .report-form { background: var(--surface); padding: var(--sp-lg); border-radius: var(--r-soft); border: 1px solid var(--danger); margin-bottom: var(--sp-lg); }
    .report-form h3 { margin: 0 0 var(--sp-md); font-size: var(--fs-lg); color: var(--danger); font-weight: 800; }
    .report-form textarea { width: 100%; padding: var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-soft); font-size: var(--fs-base); box-sizing: border-box; resize: vertical; background: var(--paper); color: var(--ink); font-family: inherit; }
    .report-actions { display: flex; gap: var(--sp-md); margin-top: var(--sp-md); justify-content: flex-end; }

    .report-success { background: var(--surface); color: var(--ink); padding: var(--sp-md); border-radius: var(--r-soft); border: 1px solid var(--rule); margin-bottom: var(--sp-lg); font-weight: 700; text-align: center; }

    .text-center { text-align: center; }
    .error-container { max-width: var(--container-max-width); margin: var(--sp-xl) auto; padding: 0 var(--sp-md); }
  `]
})
export class ProfileViewComponent implements OnInit {
  profile: UserResponse | null = null;
  currentUser: UserResponse | null = null;
  isOwnProfile = false;
  loadedImages = new Set<string>();

  onImageLoaded(url: string): void {
    this.loadedImages.add(url);
  }

  isImageLoaded(url: string): boolean {
    return this.loadedImages.has(url);
  }
  isBlocked = false;
  loadingMore = false;
  activeTab: 'posts' | 'comments' | 'projects' = 'posts';
  timeAgo = timeAgo;
  showReport = false;
  reportReason = '';
  reportSuccess = false;
  error: string | null = null;
  showDropdown = false;
  messageLoading = false;

  tabPosts: FeedPostResponse[] = [];
  tabComments: CommentResponse[] = [];
  loadingTab = false;
  page = 0;
  totalPages = 0;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private userService: UserService,
    private authService: AuthService,
    private followService: FollowService,
    private postService: PostService,
    private commentService: CommentService,
    private toastService: ToastService,
    private anonymousBrowsingService: AnonymousBrowsingService,
    private dmService: DmService,
    private seoService: SeoService
  ) {}

  ngOnInit(): void {
    const username = this.route.snapshot.paramMap.get('username');
    if (!username) {
      this.error = 'No username specified';
      return;
    }

    this.authService.checkAuth().subscribe(currentUser => {
      this.currentUser = currentUser;

      if (currentUser && currentUser.username === username) {
        this.router.navigate(['/profile']);
        return;
      }

      this.userService.getUserByUsername(username!).subscribe({
        next: (profile) => {
          this.profile = profile;
          this.isOwnProfile = this.currentUser?.id === profile.id;
          this.loadTabData();
          this.seoService.updateMeta(
            `${profile.displayName || profile.username} | Vayam`,
            profile.bio || `View ${profile.displayName || profile.username}'s profile on Vayam.`
          );
        },
        error: () => {
          this.error = 'User not found';
        }
      });
    });
  }

  get initials(): string {
    const name = this.profile?.displayName || this.profile?.username || '?';
    return name.charAt(0).toUpperCase();
  }

  toggleDropdown(): void {
    this.showDropdown = !this.showDropdown;
  }

  follow(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.currentUser) {
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    if (!this.profile) return;
    this.followService.follow(this.profile.id).subscribe({
      next: () => {
        if (this.profile) {
          this.profile.isFollowing = true;
          this.profile.followerCount++;
        }
      }
    });
  }

  unfollow(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.currentUser) {
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    if (!this.profile) return;
    this.followService.unfollow(this.profile.id).subscribe({
      next: () => {
        if (this.profile) {
          this.profile.isFollowing = false;
          this.profile.followerCount--;
        }
      }
    });
  }

  message(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.currentUser) {
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    if (!this.profile) return;
    this.messageLoading = true;
    this.dmService.createConversation({ participantIds: [this.profile.id] }).subscribe({
      next: (conv) => {
        this.router.navigate(['/dm', conv.id]);
      },
      error: () => {
        this.toastService.showError('Could not start conversation.');
        this.messageLoading = false;
      }
    });
  }

  block(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.currentUser) {
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    if (!this.profile) return;
    this.showDropdown = false;
    this.userService.blockUser(this.profile.id).subscribe({
      next: () => {
        this.isBlocked = true;
      }
    });
  }

  toggleMute(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.currentUser) {
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    if (!this.profile) return;
    this.showDropdown = false;

    if (this.profile.isMuted) {
      this.userService.unmuteUser(this.profile.id).subscribe({
        next: () => {
          if (this.profile) this.profile.isMuted = false;
        }
      });
    } else {
      this.userService.muteUser(this.profile.id).subscribe({
        next: () => {
          if (this.profile) this.profile.isMuted = true;
        }
      });
    }
  }

  unblock(): void {
    if (!this.currentUser) {
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    if (!this.profile) return;
    this.userService.unblockUser(this.profile.id).subscribe({
      next: () => {
        this.isBlocked = false;
      }
    });
  }

  openReport(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.currentUser) {
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    this.showDropdown = false;
    this.showReport = true;
    this.reportSuccess = false;
  }

  copyLink(): void {
    this.showDropdown = false;
    const url = `${window.location.origin}/u/${this.profile?.username}`;
    if (navigator.share) {
      navigator.share({
        title: this.profile?.displayName || this.profile?.username || 'Profile',
        url: url
      }).catch(console.error);
    } else {
      navigator.clipboard.writeText(url).then(() => {
        this.toastService.showSuccess('Link copied.');
      });
    }
  }

  report(): void {
    if (!this.currentUser) {
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    if (!this.profile || !this.reportReason.trim()) return;
    this.userService.reportUser(this.profile.id, this.reportReason).subscribe({
      next: () => {
        this.showReport = false;
        this.reportReason = '';
        this.reportSuccess = true;
        setTimeout(() => this.reportSuccess = false, 4000);
      }
    });
  }

  setTab(tab: 'posts' | 'comments' | 'projects'): void {
    this.activeTab = tab;
    if (tab === 'posts' || tab === 'comments') {
      this.page = 0;
      this.loadTabData();
    }
  }

  loadTabData(append = false): void {
    if (!this.profile) return;
    if (append) this.loadingMore = true;
    else this.loadingTab = true;

    if (this.activeTab === 'comments') {
      this.commentService.getUserComments(this.profile.id, this.page).subscribe({
        next: (res) => {
          this.tabComments = append ? [...this.tabComments, ...res.content] : res.content;
          this.totalPages = res.totalPages;
          this.loadingTab = this.loadingMore = false;
        },
        error: () => {
          if (append) this.page--;
          this.loadingTab = this.loadingMore = false;
        }
      });
      return;
    }

    if (this.activeTab === 'posts') {
      this.postService.getUserPosts(this.profile.id, this.page).subscribe({
        next: (res) => {
          if (append) {
            const seen = new Set(this.tabPosts.map(p => p.id));
            this.tabPosts = [...this.tabPosts, ...res.content.filter((p: FeedPostResponse) => !seen.has(p.id))];
          } else {
            this.tabPosts = res.content;
          }
          this.totalPages = res.totalPages;
          this.loadingTab = this.loadingMore = false;
        },
        error: () => {
          if (append) this.page--;
          this.loadingTab = this.loadingMore = false;
        }
      });
    }
  }

  /** Appends the next page instead of replacing the list (R-19). */
  showMore(): void {
    this.page++;
    this.loadTabData(true);
  }

  trackPostById(_: number, post: FeedPostResponse): string {
    return post.id;
  }

  onPostDeleted(post: FeedPostResponse): void {
    const idx = this.tabPosts.indexOf(post);
    if (idx === -1) return;
    this.tabPosts.splice(idx, 1);

    this.toastService.showUndo('Post deleted.', () => {
      this.tabPosts.splice(idx, 0, post);
    }, () => {
      this.postService.deletePost(post.id).subscribe({
        error: () => {
          this.tabPosts.splice(idx, 0, post);
          this.toastService.showError('Could not delete post.');
        }
      });
    });
  }

  onPostHidden(post: FeedPostResponse): void {
    const idx = this.tabPosts.indexOf(post);
    if (idx === -1) return;
    this.tabPosts.splice(idx, 1);

    this.toastService.showUndo('Post hidden from profile.', () => {
      this.tabPosts.splice(idx, 0, post);
    });
  }

}
