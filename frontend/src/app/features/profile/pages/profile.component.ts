import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UserService, UserResponse } from '../../../core/user.service';
import { OverlayDirective } from '../../../shared/directives/overlay.directive';
import { SentenceCasePipe } from '../../../core/sentence-case.pipe';
import { PostService, FeedPostResponse } from '../../../core/post.service';
import { CommentService, CommentResponse } from '../../../core/comment.service';
import { AuthService } from '../../../core/auth.service';
import { FollowService, FollowCountResponse } from '../../../core/follow.service';
import { HttpClient } from '@angular/common/http';
import { ImageCropperComponent, ImageCroppedEvent } from 'ngx-image-cropper';
import { environment } from '../../../../environments/environment';
import { ToastService } from '../../../core/toast.service';
import { timeAgo } from '../../../core/time-ago';
import { PostCardComponent } from '../../../shared/components/post-card.component';
import { ProjectListComponent } from '../../project/components/project-list/project-list.component';

@Component({
    selector: 'app-profile',
    imports: [CommonModule, FormsModule, RouterLink, ImageCropperComponent, PostCardComponent, ProjectListComponent, SentenceCasePipe, OverlayDirective],
    template: `
    <div class="profile-container">
      <div class="profile-header-card">
        @if (profile) {
          <div class="cover-container">
            @if (profile.coverUrl) {
              <img [src]="profile.coverUrl" class="cover-image" alt="Cover" />
            }
            @if (!profile.coverUrl) {
              <div class="cover-placeholder"></div>
            }
            <button class="btn-edit-cover" (click)="coverInput.click()" title="Change cover">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
            </button>
            @if (profile.coverUrl) {
              <button class="btn-remove-cover" (click)="removeCover()" title="Remove cover">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"></path></svg>
              </button>
            }
            <input #coverInput type="file" accept="image/jpeg,image/png,image/webp" (change)="onCoverSelect($event)" hidden />
          </div>
        }

        <div class="profile-header-top">
          <div class="avatar-container">
            @if (profile?.avatarUrl) {
              <img
                [src]="profile!.avatarUrl" alt="Avatar" class="avatar-image" />
            } @else {
              <div class="avatar-fallback">{{ initials }}</div>
            }
            @if (profile?.avatarUrl) {
              <button class="btn-remove-avatar" (click)="removeAvatar()" title="Remove avatar">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"></path></svg>
              </button>
            }
            <button class="btn-edit-avatar" (click)="avatarInput.click()" title="Change avatar">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            </button>
            <input #avatarInput type="file" accept="image/jpeg,image/png,image/gif,image/webp" (change)="onAvatarSelect($event)" hidden />
          </div>

          <div class="profile-actions">
            @if (!isEditing) {
              <button class="btn-secondary" (click)="shareProfile()">Share Profile</button>
            }
            @if (!isEditing) {
              <button class="btn-secondary" (click)="startEditing()">Edit profile</button>
            }
            @if (isEditing) {
              <button class="btn-primary" (click)="saveProfile()" [disabled]="saving">Save</button>
            }
            @if (isEditing) {
              <button class="btn-secondary" (click)="cancelEditing()">Cancel</button>
            }
            <button class="btn-icon" routerLink="/settings" title="Settings">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
            </button>
          </div>
        </div>

        @if (!isEditing) {
          <div class="profile-info">
            <h1 class="display-name">{{ profile?.displayName || profile?.username }}</h1>
            <p class="username">u/{{ profile?.username }}</p>
            <div class="badges">
              <span class="role-badge">{{ profile?.role | sentenceCase }}</span>
            </div>
            @if (profile?.bio) {
              <p class="bio">{{ profile?.bio }}</p>
            }
            <div class="metadata-row">
              @if (profile?.location) {
                <div class="meta-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  <span>{{ profile?.location }}</span>
                </div>
              }
              @if (profile?.website) {
                <div class="meta-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
                  <a [href]="profile?.website" target="_blank">{{ profile?.website }}</a>
                </div>
              }
              <div class="meta-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                <span>Joined {{ profile?.createdAt | date:'MMMM yyyy' }}</span>
              </div>
            </div>
            @if (profile) {
              <div class="follow-stats">
                <div class="stat"><strong>{{ profile.followingCount }}</strong> <span>Following</span></div>
                <div class="stat"><strong>{{ profile.followerCount }}</strong> <span>Followers</span></div>
                <div class="stat"><strong>{{ profile.postCount || 0 }}</strong> <span>Posts</span></div>
                <div class="stat"><strong>{{ profile.commentCount || 0 }}</strong> <span>Comments</span></div>
              </div>
            }
          </div>
        }

        @if (isEditing) {
          <div class="profile-edit-form">
            <div class="form-group">
              <label>Display name</label>
              <input [(ngModel)]="editData.displayName" placeholder="Your display name" />
            </div>
            <div class="form-group">
              <label>Bio</label>
              <textarea [(ngModel)]="editData.bio" placeholder="Tell us about yourself" rows="3"></textarea>
            </div>
            <div class="form-row">
              <div class="form-group half">
                <label>Location</label>
                <input [(ngModel)]="editData.location" placeholder="City, country" />
              </div>
              <div class="form-group half">
                <label>Website</label>
                <input [(ngModel)]="editData.website" placeholder="https://..." />
              </div>
            </div>
            @if (uploadError) {
              <div class="upload-error">{{ uploadError }}</div>
            }
          </div>
        }
      </div>

      <div class="activity-section">
        <div class="tabs">
          <button [class.active]="activeTab === 'posts'" (click)="setTab('posts')">Posts</button>
          <button [class.active]="activeTab === 'comments'" (click)="setTab('comments')">Comments</button>
          <button [class.active]="activeTab === 'saved'" (click)="setTab('saved')">Saved</button>
          <button [class.active]="activeTab === 'upvoted'" (click)="setTab('upvoted')">Upvoted</button>
          <button [class.active]="activeTab === 'projects'" (click)="setTab('projects')">Projects</button>
        </div>

        <div class="tab-content">
          @switch (activeTab) {
            @case ('projects') {
              <div>
                @if (profile) {
                  <app-project-list [userId]="profile.id" [editable]="true"></app-project-list>
                }
              </div>
            }
            @default {
              <div>
                @if (loadingTab) {
                  <div class="loading">Loading...</div>
                }
                @if (!loadingTab && activeTab === 'comments' && tabComments.length === 0) {
                  <div class="empty-state">
                    <p>No comments found.</p>
                  </div>
                }
                @if (!loadingTab && activeTab !== 'comments' && tabPosts.length === 0) {
                  <div class="empty-state">
                    <p>Nothing to see here yet.</p>
                  </div>
                }
                @if (!loadingTab && activeTab === 'comments') {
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
                  </div>
                }
                @if (!loadingTab && activeTab !== 'comments') {
                  <div class="feed-posts">
                    @for (post of tabPosts; track trackPostById($index, post)) {
                      <app-post-card
                        [post]="post"
                        (deleteRequested)="onPostDeleted(post)"
                        (hidden)="onPostHidden(post)"
                        (savedChange)="onSavedChange(post, $event)">
                      </app-post-card>
                    }
                  </div>
                }
                @if (!loadingTab && page < totalPages - 1) {
                  <div class="show-more">
                    <button type="button" (click)="showMore()" [disabled]="loadingMore">{{ loadingMore ? 'Loading…' : 'Show more' }}</button>
                  </div>
                }
              </div>
            }
          }
        </div>
      </div>
    </div>

    <!-- Crop Modal -->
    @if (showCropModal) {
      <div class="modal-overlay" appOverlay (appOverlayClose)="cancelCrop()">
        <div class="modal-content crop-modal" role="dialog" aria-modal="true" aria-labelledby="crop-title">
          <h3 id="crop-title">Adjust profile picture</h3>
          <div class="crop-area">
            <image-cropper
              [imageChangedEvent]="imageChangedEvent"
              [maintainAspectRatio]="true"
              [aspectRatio]="1 / 1"
              format="jpeg"
              [transform]="transform"
              (imageCropped)="imageCropped($event)"
              (loadImageFailed)="loadImageFailed()">
            </image-cropper>
          </div>
          <div class="zoom-control">
            <label>Zoom</label>
            <input type="range" min="1" max="3" step="0.1" [(ngModel)]="scale" (ngModelChange)="updateScale()">
          </div>
          <div class="modal-actions">
            <button class="btn-secondary" (click)="cancelCrop()">Cancel</button>
            <button class="btn-primary" (click)="saveCrop()">Save crop</button>
          </div>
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
    .btn-edit-cover { position: absolute; bottom: 12px; right: 12px; width: 36px; height: 36px; border-radius: var(--r-round); background: var(--ink); color: var(--paper); border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform 0.2s; z-index: 2; }
    .btn-edit-cover:hover { transform: scale(1.1); }
    .btn-remove-cover { position: absolute; bottom: 12px; right: 56px; width: 36px; height: 36px; border-radius: var(--r-round); background: var(--danger); color: var(--on-danger); border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform 0.2s; z-index: 2; }
    .btn-remove-cover:hover { transform: scale(1.1); }

    .profile-header-top { display: flex; justify-content: space-between; align-items: flex-start; padding: 0 var(--sp-xl); margin-top: -70px; margin-bottom: var(--sp-lg); }

    .avatar-container { position: relative; width: 140px; height: 140px; }
    .avatar-image { width: 140px; height: 140px; border-radius: var(--r-round); object-fit: cover; border: 4px solid var(--surface); }
    .avatar-fallback { width: 140px; height: 140px; border-radius: var(--r-round); background: var(--ink); color: var(--paper); display: flex; align-items: center; justify-content: center; font-size: var(--fs-4xl); font-weight: 800; border: 4px solid var(--surface); }
    .btn-edit-avatar { position: absolute; bottom: 4px; right: 4px; width: 36px; height: 36px; border-radius: var(--r-round); background: var(--ink); color: var(--paper); border: 2px solid var(--surface); cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform 0.2s; z-index: 2; }
    .btn-edit-avatar:hover { transform: scale(1.1); }

    .btn-remove-avatar { position: absolute; bottom: 4px; left: 4px; width: 36px; height: 36px; border-radius: var(--r-round); background: var(--danger); color: var(--on-danger); border: 2px solid var(--surface); cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform 0.2s; z-index: 2; }
    .btn-remove-avatar:hover { transform: scale(1.1); }

    .profile-actions { display: flex; gap: var(--sp-sm); align-items: center; }
    .btn-primary { background: var(--ink); color: var(--paper); border: 1px solid var(--ink); padding: var(--sp-sm) var(--sp-md); border-radius: var(--r-soft); font-weight: 600; font-size: var(--fs-label); cursor: pointer; transition: opacity 0.2s; }
    .btn-primary:hover { opacity: 0.8; }
    .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

    .btn-secondary { background: transparent; color: var(--ink); border: 1px solid var(--rule); padding: var(--sp-sm) var(--sp-md); border-radius: var(--r-soft); font-weight: 600; font-size: var(--fs-label); cursor: pointer; transition: background 0.2s; }
    .btn-secondary:hover { background: var(--hover); }

    .btn-icon { background: transparent; color: var(--muted); border: 1px solid var(--rule); padding: var(--sp-sm); border-radius: var(--r-soft); cursor: pointer; transition: background-color 0.2s, color 0.2s, border-color 0.2s, opacity 0.2s; display: flex; align-items: center; justify-content: center; }
    .btn-icon:hover { color: var(--ink); background: var(--hover); }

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

    .profile-edit-form { margin-top: var(--sp-md); }
    .form-group { margin-bottom: var(--sp-md); }
    .form-row { display: flex; gap: var(--sp-md); margin-bottom: var(--sp-md); }
    .form-group.half { flex: 1; margin-bottom: 0; }
    .form-group label { display: block; margin-bottom: var(--sp-sm); font-weight: 600; color: var(--ink); font-size: var(--fs-label); }
    .form-group input, .form-group textarea { width: 100%; padding: var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-soft); background: var(--paper); color: var(--ink); font-family: inherit; font-size: var(--fs-base); box-sizing: border-box; }
    .form-group input:focus, .form-group textarea:focus { border-color: var(--ink); }
    .form-group textarea { resize: vertical; min-height: 80px; }
    .upload-error { color: var(--danger); font-size: var(--fs-sm); margin-top: var(--sp-sm); }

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


    @media (max-width: 767px) {
      .profile-container { padding: var(--sp-md) 0; }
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

      .profile-actions { flex-direction: column; width: 100%; margin-top: var(--sp-sm); align-self: center; gap: var(--sp-sm); }
      .profile-actions > button { width: 100%; text-align: center; justify-content: center; }

      .profile-info { padding: var(--sp-sm) var(--sp-md) var(--sp-lg); text-align: center; }
      .display-name { font-size: var(--fs-xl); }
      .metadata-row { justify-content: center; gap: var(--sp-md); }

      .follow-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; justify-items: center; }
      .stat { flex-direction: column; align-items: center; gap: var(--sp-xs); }
      .stat span { font-size: var(--fs-xs); }

      .tabs { gap: 0; overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; -ms-overflow-style: none; }
      .tabs::-webkit-scrollbar { display: none; }
      .tabs button { min-width: 80px; font-size: var(--fs-sm); white-space: nowrap; padding-bottom: var(--sp-md); }

      .form-row { flex-direction: column; gap: 0; }


    }
    @media (min-width: 768px) and (max-width: 1023px) {
      .profile-container { padding: var(--sp-lg) var(--sp-md); }
    }


    .modal-overlay { position: fixed; inset: 0; background: var(--scrim); display: flex; align-items: center; justify-content: center; z-index: 2000; padding: var(--sp-md); }
    .modal-content { background: var(--surface); border-radius: var(--r-soft); padding: var(--sp-xl); width: 100%; max-width: 500px; border: 1px solid var(--rule); display: flex; flex-direction: column; gap: var(--sp-lg); }
    .crop-modal h3 { margin: 0; color: var(--ink); font-size: var(--fs-lg); font-weight: 800; }
    .crop-area { width: 100%; height: 350px; background: var(--scrim); border-radius: var(--r-soft); overflow: hidden; display: flex; align-items: center; justify-content: center; }
    .zoom-control { display: flex; align-items: center; gap: var(--sp-md); }
    .zoom-control label { color: var(--ink); font-size: var(--fs-label); font-weight: 600; }
    .zoom-control input { flex: 1; accent-color: var(--ink); }
    .modal-actions { display: flex; justify-content: flex-end; gap: var(--sp-md); }
  `]
})
export class ProfileComponent implements OnInit {
  profile: UserResponse | null = null;
  isEditing = false;
  saving = false;

  editData = {
    displayName: '',
    bio: '',
    location: '',
    website: ''
  };

  followCounts: FollowCountResponse | null = null;

  activeTab: 'posts' | 'comments' | 'saved' | 'upvoted' | 'projects' = 'posts';
  loadingMore = false;
  timeAgo = timeAgo;
  tabPosts: FeedPostResponse[] = [];
  tabComments: CommentResponse[] = [];
  loadingTab = false;
  page = 0;
  totalPages = 0;

  selectedFile: File | null = null;
  uploadError = '';

  showCropModal = false;
  imageChangedEvent: Event | null = null;
  croppedImage: Blob | null | undefined = null;
  scale = 1;
  transform: any = {};

  constructor(
    private authService: AuthService,
    private userService: UserService,
    private postService: PostService,
    private commentService: CommentService,
    private followService: FollowService,
    private router: Router,
    private http: HttpClient,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.userService.getMyProfile().subscribe({
      next: (profile) => {
        this.profile = profile;
        this.loadFollowCounts(profile.id);
        this.loadTabData();
      },
      error: () => this.router.navigate(['/login'])
    });
  }

  loadFollowCounts(userId: string): void {
    this.followService.getFollowCounts(userId).subscribe({
      next: (counts) => this.followCounts = counts
    });
  }

  setTab(tab: 'posts' | 'comments' | 'saved' | 'upvoted' | 'projects'): void {
    this.activeTab = tab;
    if (tab === 'projects') return;

    this.page = 0;
    this.loadTabData();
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
          else this.tabComments = [];
          this.loadingTab = this.loadingMore = false;
        }
      });
      return;
    }

    let req;
    if (this.activeTab === 'posts') {
      req = this.postService.getUserPosts(this.profile.id, this.page);
    } else if (this.activeTab === 'saved') {
      req = this.postService.getUserSavedPosts(this.profile.id, this.page);
    } else if (this.activeTab === 'upvoted') {
      req = this.postService.getUserUpvotedPosts(this.profile.id, this.page);
    }

    if (req) {
      req.subscribe({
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

  get initials(): string {
    const name = this.profile?.displayName || this.profile?.username || '?';
    return name.charAt(0).toUpperCase();
  }

  startEditing(): void {
    this.isEditing = true;
    this.editData = {
      displayName: this.profile?.displayName || '',
      bio: this.profile?.bio || '',
      location: this.profile?.location || '',
      website: this.profile?.website || ''
    };
  }

  cancelEditing(): void {
    this.isEditing = false;
  }

  onAvatarSelect(event: Event): void {
    this.uploadError = '';
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      this.uploadError = 'Unsupported file type.';
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.uploadError = 'File exceeds the 5MB limit.';
      input.value = '';
      return;
    }

    this.imageChangedEvent = event;
    this.showCropModal = true;
    this.scale = 1;
    this.transform = { scale: 1 };
  }

  imageCropped(event: ImageCroppedEvent) {
    this.croppedImage = event.blob;
  }

  loadImageFailed() {
    this.uploadError = 'Could not load image for cropping.';
    this.cancelCrop();
  }

  updateScale() {
    this.transform = { ...this.transform, scale: this.scale };
  }

  cancelCrop() {
    this.showCropModal = false;
    this.imageChangedEvent = null;
    this.croppedImage = null;
  }

  async saveCrop() {
    if (this.croppedImage) {
      this.selectedFile = new File([this.croppedImage], 'avatar.jpg', { type: 'image/jpeg' });

      this.saving = true;
      try {
        const formData = new FormData();
        formData.append('file', this.selectedFile);
        formData.append('prefix', 'avatars');

        const res = await this.http.post<{ url: string }>(
          `${environment.apiUrl}/storage/upload`, formData
        ).toPromise();

        if (res && res.url) {
          await this.userService.updateProfile({ avatarUrl: res.url }).toPromise();
          if (this.profile) this.profile.avatarUrl = res.url;
        }
      } catch (e) {
        this.uploadError = 'Could not upload avatar.';
      }
      this.saving = false;
    }
    this.showCropModal = false;
    this.imageChangedEvent = null;
  }

  saveProfile(): void {
    this.saving = true;
    this.userService.updateProfile(this.editData).subscribe({
      next: (res) => {
        this.profile = res;
        this.isEditing = false;
        this.saving = false;
        this.toastService.showSuccess('Profile updated.');
      },
      error: () => {
        this.saving = false;
        this.toastService.showError('Could not update profile.');
      }
    });
  }

  removeAvatar(): void {
    if (confirm('Are you sure you want to remove your avatar?')) {
      this.userService.deleteAvatar().subscribe({
        next: (res) => {
          this.profile = res;
          this.toastService.showSuccess('Avatar removed.');
        },
        error: () => {
          this.toastService.showError('Could not remove avatar.');
        }
      });
    }
  }

  onCoverSelect(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('prefix', 'covers');

      this.http.post<{objectName: string, url: string}>(`${environment.apiUrl}/storage/upload`, formData).subscribe({
        next: (res) => {
          this.userService.updateProfile({ coverUrl: res.url }).subscribe({
            next: (updatedProfile) => {
              this.profile = updatedProfile;
              this.toastService.showSuccess('Cover photo updated.');
            },
            error: () => this.toastService.showError('Could not save cover photo.')
          });
        },
        error: () => this.toastService.showError('Could not upload the file.')
      });
    }
  }

  removeCover(): void {
    if (confirm('Are you sure you want to remove your cover photo?')) {
      this.userService.updateProfile({ coverUrl: '' }).subscribe({
        next: (res) => {
          this.profile = res;
          this.toastService.showSuccess('Cover photo removed.');
        },
        error: () => this.toastService.showError('Could not remove cover photo.')
      });
    }
  }

  shareProfile(): void {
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

  /** Appends the next page instead of replacing the list (R-19). */
  showMore(): void {
    this.page++;
    this.loadTabData(true);
  }

  trackPostById(_: number, post: FeedPostResponse): string {
    return post.id;
  }

  /** Unsaving from the Saved tab takes the post off the list. */
  onSavedChange(post: FeedPostResponse, saved: boolean): void {
    if (this.activeTab === 'saved' && !saved) {
      this.tabPosts = this.tabPosts.filter(p => p.id !== post.id);
    }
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
