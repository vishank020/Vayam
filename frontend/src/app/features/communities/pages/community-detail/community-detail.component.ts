import { Component, OnInit, HostListener } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { CommunityService, CommunityResponse, CommunityMemberResponse, InviteResponse, CommunityRuleResponse, JoinRequestResponse, InviteLinkResponse, BanResponse, ModLogResponse, CommunityAnalyticsResponse, CommunityTagResponse } from '../../../../core/community.service';
import { SentenceCasePipe } from '../../../../core/sentence-case.pipe';
import { UserService } from '../../../../core/user.service';
import { AuthService } from '../../../../core/auth.service';
import { PostService, FeedPostResponse } from '../../../../core/post.service';
import { ToastService } from '../../../../core/toast.service';
import { timeAgo } from '../../../../core/time-ago';
import { AnonymousBrowsingService } from '../../../../core/anonymous-browsing.service';
import { PostCardComponent } from '../../../../shared/components/post-card.component';
import { ImageCropperComponent, ImageCroppedEvent } from 'ngx-image-cropper';
import { environment } from '../../../../../environments/environment';
import { SeoService } from '../../../../core/seo.service';
import { CommunitySkeletonComponent } from '../../../../shared/components/community-skeleton.component';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';
import { textOn } from '../../../../core/theme.service';
import { OverlayDirective } from '../../../../shared/directives/overlay.directive';

@Component({
    selector: 'app-community-detail',
    imports: [CommonModule, FormsModule, PostCardComponent, ImageCropperComponent, CommunitySkeletonComponent, PostSkeletonComponent, SentenceCasePipe, OverlayDirective],
    template: `
    <div class="container">
      @if (loading && !error) {
        <app-community-skeleton></app-community-skeleton>
      }
      @if (error) {
        <div class="error-message">{{ error }}</div>
      }

      @if (community && !loading) {
        <div>
          <div class="banner img-wrapper" [class.banner--empty]="!community.bannerUrl">
            @if (community.bannerUrl && !isImageLoaded(community.bannerUrl)) {
              <div class="skeleton skeleton-overlay"></div>
            }
            @if (community.bannerUrl) {
              <img [src]="community.bannerUrl" (load)="onImageLoaded(community.bannerUrl)" alt="banner" class="banner-img">
            }
            @if (!community.bannerUrl) {
              <div class="banner-fallback"></div>
            }
          </div>
          <div class="header">
            <div class="header-left">
              @if (community.avatarUrl) {
                <div class="avatar img-wrapper">
                  @if (!isImageLoaded(community.avatarUrl)) {
                    <div class="skeleton skeleton-overlay"></div>
                  }
                  <img [src]="community.avatarUrl" (load)="onImageLoaded(community.avatarUrl)" alt="avatar" class="avatar-img">
                </div>
              }
              @if (!community.avatarUrl) {
                <div class="avatar avatar-fallback">
                  {{ community.name.charAt(0).toUpperCase() }}
                </div>
              }
              <div>
                <h1>{{ community.name }}</h1>
                <div class="community-slug">c/{{ community.slug }}</div>
                <div class="header-meta">
                <span class="badge" [ngClass]="{
                  'public': community.visibility === 'PUBLIC',
                  'restricted': community.visibility === 'RESTRICTED',
                  'private': community.visibility === 'PRIVATE'
                }">
                    {{ community.visibility === 'PUBLIC' ? 'Public' : (community.visibility === 'RESTRICTED' ? 'Restricted' : 'Private') }}
                  </span>
                  @if (community.role !== 'NONE') {
                    <span class="role-badge">{{ community.role | sentenceCase }}</span>
                  }
                  <span class="stat">{{ community.memberCount }} {{ community.memberCount === 1 ? 'member' : 'members' }}</span>
                </div>
              </div>
            </div>
            <div class="actions">
              @if (!community.isMember && (community.visibility === 'PUBLIC' || community.visibility === 'RESTRICTED')) {
                <button class="btn-primary" (click)="joinCommunity()">Join</button>
              }
              @if (!community.isMember && community.visibility === 'PRIVATE' && !myJoinRequest) {
                <button class="btn-primary" (click)="joinCommunity()">Request to join</button>
              }
              @if (!community.isMember && community.visibility === 'PRIVATE' && myJoinRequest?.status === 'PENDING') {
                <button class="btn-secondary" disabled>Request pending</button>
              }
              @if (canCreatePost()) {
                <button class="btn-primary" (click)="navigateToCreatePost()">Create post</button>
              }
              @if (canCreatePost()) {
                <button class="btn-secondary" disabled>Create poll (coming soon)</button>
              }
              @if (community.isMember && community.role !== 'OWNER') {
                <button class="btn-danger-outline" (click)="leaveCommunity()">Leave</button>
              }
            </div>
          </div>
          <p class="description">{{ community.description || 'No description' }}</p>
          <p class="meta-text">Created by u/{{ community.ownerUsername }} &middot; {{ community.createdAt | date:'mediumDate' }}</p>
          <div class="tabs">
            <button class="tab-about" [class.active]="activeTab === 'about'" (click)="activeTab = 'about'">About</button>
            <button [class.active]="activeTab === 'posts'" (click)="switchToPosts()">Posts</button>
            <button [class.active]="activeTab === 'members'" (click)="switchToMembers()">Members</button>
            @if (canManage()) {
              <button [class.active]="activeTab === 'settings'" (click)="activeTab = 'settings'">Settings</button>
            }
            @if (community.role === 'OWNER' || community.role === 'ADMIN') {
              <button [class.active]="activeTab === 'analytics'" (click)="activeTab = 'analytics'">Analytics</button>
            }
          </div>
          <div class="with-context" [class.has-context]="activeTab === 'posts'">
            @if (activeTab === 'posts') {
              <div class="tab-content">
                <div class="post-type-filters">
                  <button class="filter-pill" [class.active]="selectedPostTypeFilter === ''" (click)="setPostTypeFilter('')">All</button>
                  <button class="filter-pill" [class.active]="selectedPostTypeFilter === 'GENERAL'" (click)="setPostTypeFilter('GENERAL')">General</button>
                  <button class="filter-pill" [class.active]="selectedPostTypeFilter === 'ACHIEVEMENT'" (click)="setPostTypeFilter('ACHIEVEMENT')">Achievement</button>
                  <button class="filter-pill" [class.active]="selectedPostTypeFilter === 'PROJECT'" (click)="setPostTypeFilter('PROJECT')">Project</button>
                  <button class="filter-pill" [class.active]="selectedPostTypeFilter === 'JOB'" (click)="setPostTypeFilter('JOB')">Job</button>
                </div>
                @if (communityTags && communityTags.length > 0) {
                  <div class="post-type-filters tag-filters">
                    <button class="filter-pill" [class.active]="selectedTagIdFilter === null" (click)="setTagIdFilter(null)">
                      All tags
                    </button>
                    @for (tag of communityTags; track tag) {
                      <button class="filter-pill"
                        [class.active]="selectedTagIdFilter === tag.id"
                        (click)="setTagIdFilter(tag.id)"
                        [style.border-color]="tag.color"
                        [style.color]="selectedTagIdFilter === tag.id ? tagTextColor(tag.color) : tag.color"
                        [style.background-color]="selectedTagIdFilter === tag.id ? tag.color : 'transparent'">
                        {{ tag.name }}
                      </button>
                    }
                  </div>
                }
                @if (postsLoading) {
                  <app-post-skeleton [count]="3"></app-post-skeleton>
                }
                @if (!postsLoading && posts.length === 0) {
                  <div class="empty-section">No posts in this community yet.</div>
                }
                @if (!postsLoading) {
                  <div class="post-list">
                    @for (post of posts; track trackPostById($index, post)) {
                      <app-post-card
                        [post]="post"
                        [showCommunity]="false"
                        (deleteRequested)="onPostDeleted(post)"
                        (hidden)="onPostHidden(post)">
                      </app-post-card>
                    }
                  </div>
                }
                @if (!postsLoading && postsPage < postsTotalPages - 1) {
                  <div class="show-more">
                    <button type="button" (click)="showMorePosts()" [disabled]="postsLoadingMore">{{ postsLoadingMore ? 'Loading…' : 'Show more' }}</button>
                  </div>
                }
              </div>
            }
            <!-- ≥1280: About sits beside the posts instead of behind a tab (R-13). -->
            @if (activeTab === 'posts') {
              <aside class="context-column" aria-label="About this community">
                <h3>About</h3>
                <p class="context-meta">{{ community.memberCount }} {{ community.memberCount === 1 ? 'member' : 'members' }} &middot; since {{ community.createdAt | date:'MMM yyyy' }}</p>
                <ng-container *ngTemplateOutlet="rulesBlock"></ng-container>
              </aside>
            }
          </div>
          @if (activeTab === 'about') {
            <div class="tab-content">
              <ng-container *ngTemplateOutlet="rulesBlock"></ng-container>
            </div>
          }
          <ng-template #rulesBlock>
            @if (rules.length > 0) {
              <div class="section">
                <h3>Rules</h3>
                <div class="rules-list">
                  @for (r of rules; track r; let i = $index) {
                    <div class="rule">
                      <span class="rule-num">{{ i + 1 }}.</span>
                      <div>
                        <strong>{{ r.title }}</strong>
                        @if (r.description) {
                          <p>{{ r.description }}</p>
                        }
                      </div>
                    </div>
                  }
                </div>
              </div>
            }
          </ng-template>
          @if (activeTab === 'members') {
            <div class="tab-content">
              <div class="section">
                <div class="member-toolbar">
                  <input type="text" placeholder="Search members..." [(ngModel)]="memberSearch" (input)="searchMembers()" class="search-input">
                  <select [(ngModel)]="memberRoleFilter" (change)="searchMembers()" class="filter-select">
                    <option value="">All roles</option>
                    <option value="OWNER">Owner</option>
                    <option value="ADMIN">Admins</option>
                    <option value="MOD">Moderators</option>
                    <option value="MEMBER">Members</option>
                  </select>
                  @if (canInvite()) {
                    <button class="btn-primary" (click)="showInviteModal = true">Invite</button>
                  }
                </div>
                <div class="member-list">
                  @for (m of filteredMembers; track m) {
                    <div class="member">
                      <div class="member-info">
                        @if (m.avatarUrl) {
                          <div class="member-avatar">
                            <img [src]="m.avatarUrl" alt="" class="member-avatar-img">
                          </div>
                        }
                        @if (!m.avatarUrl) {
                          <div class="member-avatar member-avatar-fallback">
                            {{ m.username.charAt(0).toUpperCase() }}
                          </div>
                        }
                        <div>
                          <span class="member-username">&#64;{{ m.username }}</span>
                          <span class="role-tag" [class.owner]="m.role === 'OWNER'" [class.admin]="m.role === 'ADMIN'" [class.mod]="m.role === 'MOD'">{{ m.role | sentenceCase }}</span>
                        </div>
                      </div>
                      @if (canManage() && m.userId !== currentUserId) {
                        <div class="member-actions">
                          <div class="member-menu-container">
                            <button class="member-menu-trigger" (click)="toggleMemberMenu(m, $event)" title="Member actions">
                              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <circle cx="12" cy="5" r="1.5"></circle>
                                <circle cx="12" cy="12" r="1.5"></circle>
                                <circle cx="12" cy="19" r="1.5"></circle>
                              </svg>
                            </button>
                            @if (openMemberMenuId === m.userId) {
                              <div class="member-dropdown" (click)="stopPropagation($event)">
                                @if (canPromoteMember(m, 'ADMIN')) {
                                  <button class="menu-item" (click)="demoteOrPromoteMember(m, 'ADMIN'); closeMemberMenu()">
                                    Promote to admin
                                  </button>
                                }
                                @if (canPromoteMember(m, 'MOD')) {
                                  <button class="menu-item" (click)="demoteOrPromoteMember(m, 'MOD'); closeMemberMenu()">
                                    {{ getRoleRank(m.role) > getRoleRank('MOD') ? 'Demote to moderator' : 'Promote to moderator' }}
                                  </button>
                                }
                                @if (canPromoteMember(m, 'MEMBER')) {
                                  <button class="menu-item" (click)="demoteOrPromoteMember(m, 'MEMBER'); closeMemberMenu()">
                                    Demote to member
                                  </button>
                                }
                                @if ((canPromoteMember(m, 'ADMIN') || canPromoteMember(m, 'MOD') || canPromoteMember(m, 'MEMBER')) && (canRemoveMember(m) || canBanMember(m))) {
                                  <div class="menu-divider"></div>
                                }
                                @if (canRemoveMember(m)) {
                                  <button class="menu-item text-danger" (click)="removeMember(m); closeMemberMenu()">
                                    Remove from community
                                  </button>
                                }
                                @if (canBanMember(m)) {
                                  <button class="menu-item text-danger" (click)="openBanModal(m); closeMemberMenu()">
                                    Ban from community
                                  </button>
                                }
                              </div>
                            }
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
              @if (canManage()) {
                <div class="section">
                  <h3>Pending join requests ({{ joinRequests.length }})</h3>
                  @if (joinRequests.length === 0) {
                    <div class="empty-section">No pending requests.</div>
                  }
                  @if (joinRequests.length > 0) {
                    <div class="request-list">
                      @for (req of joinRequests; track req) {
                        <div class="request">
                          <span>&#64;{{ req.username }}</span>
                          <div class="request-actions">
                            <button class="btn-sm btn-success" (click)="approveRequest(req.id)">Approve</button>
                            <button class="btn-sm btn-danger" (click)="rejectRequest(req.id)">Reject</button>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
              @if (canInvite()) {
                <div class="section">
                  <h3>Pending invites</h3>
                  @if (invites.length === 0) {
                    <div class="empty-section">No pending invites.</div>
                  }
                  @if (invites.length > 0) {
                    <div class="invite-list">
                      @for (inv of invites; track inv) {
                        <div class="invite">
                          <span>&#64;{{ inv.inviteeUsername }}</span>
                          <span class="invite-status">{{ inv.status }}</span>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }
          @if (activeTab === 'analytics') {
            <div class="tab-content">
              <div class="analytics-grid">
                <div class="analytics-card">
                  <span class="analytics-value">{{ analytics.totalMembers }}</span>
                  <span class="analytics-label">Members</span>
                </div>
                <div class="analytics-card">
                  <span class="analytics-value">{{ analytics.totalPosts }}</span>
                  <span class="analytics-label">Posts</span>
                </div>
                <div class="analytics-card">
                  <span class="analytics-value">{{ analytics.totalComments }}</span>
                  <span class="analytics-label">Comments</span>
                </div>
                <div class="analytics-card">
                  <span class="analytics-value">{{ analytics.activeAuthors }}</span>
                  <span class="analytics-label">Active authors</span>
                </div>
              </div>
            </div>
          }
          @if (activeTab === 'settings') {
            <div class="tab-content">
              @if (canManage()) {
                <div class="section branding-section">
                  <h3>Branding</h3>
                  <div class="branding-grid">
                    <div class="branding-item">
                      <label>Community avatar</label>
                      <div class="branding-preview">
                        @if (editAvatarUrl) {
                          <div class="avatar avatar-lg">
                            <img [src]="editAvatarUrl" alt="" class="avatar-img-lg">
                          </div>
                        }
                        @if (!editAvatarUrl) {
                          <div class="avatar avatar-lg avatar-fallback">
                            {{ community.name.charAt(0).toUpperCase() }}
                          </div>
                        }
                      </div>
                      <div class="branding-actions">
                        <button class="btn-primary btn-sm" type="button" (click)="avatarInput.click()">Change avatar</button>
                        @if (editAvatarUrl) {
                          <button class="btn-danger-outline btn-sm" type="button" (click)="removeAvatar()">Remove</button>
                        }
                      </div>
                      <input #avatarInput type="file" accept="image/jpeg,image/png,image/gif,image/webp" (change)="onAvatarSelected($event)" hidden>
                    </div>
                    <div class="branding-item">
                      <label>Community banner</label>
                      <div class="branding-preview branding-preview--banner">
                        @if (editBannerUrl) {
                          <img [src]="editBannerUrl" alt="" class="banner-preview-img">
                        }
                        @if (!editBannerUrl) {
                          <div class="banner-preview-fallback"></div>
                        }
                      </div>
                      <div class="branding-actions">
                        <button class="btn-primary btn-sm" type="button" (click)="bannerInput.click()">Change banner</button>
                        @if (editBannerUrl) {
                          <button class="btn-danger-outline btn-sm" type="button" (click)="removeBanner()">Remove</button>
                        }
                      </div>
                      <input #bannerInput type="file" accept="image/jpeg,image/png,image/webp" (change)="onBannerSelected($event)" hidden>
                    </div>
                  </div>
                </div>
              }
              <div class="section">
                <h3>Community settings</h3>
                <div class="form-group">
                  <label for="editName">Name</label>
                  <input id="editName" [(ngModel)]="editName" class="form-input">
                </div>
                <div class="form-group">
                  <label for="editDesc">Description</label>
                  <textarea id="editDesc" [(ngModel)]="editDescription" rows="3" class="form-input"></textarea>
                </div>
                <div class="form-group">
                  <label for="editVis">Visibility</label>
                  <select id="editVis" [(ngModel)]="editVisibility" class="form-input">
                    <option value="PUBLIC">Public</option>
                    <option value="RESTRICTED">Restricted</option>
                    <option value="PRIVATE">Private</option>
                  </select>
                </div>
                <button class="btn-primary" (click)="saveSettings()" [disabled]="saving">{{ saving ? 'Saving...' : 'Save settings' }}</button>
              </div>
              @if (canManage()) {
                <div class="section">
                  <h3>Rules</h3>
                  <div class="rule-form">
                    <input [(ngModel)]="newRuleTitle" placeholder="Rule title" class="form-input">
                    <input [(ngModel)]="newRuleDesc" placeholder="Description (optional)" class="form-input">
                    <button class="btn-primary btn-sm" (click)="addRule()">Add rule</button>
                  </div>
                  @if (rules.length > 0) {
                    <div class="rules-list">
                      @for (r of rules; track r; let i = $index) {
                        <div class="rule">
                          <span class="rule-num">{{ i + 1 }}.</span>
                          <div>
                            <strong>{{ r.title }}</strong>
                            @if (r.description) {
                              <p>{{ r.description }}</p>
                            }
                          </div>
                          <button class="btn-danger btn-sm" (click)="deleteRule(r.id)">&times;</button>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
              @if (canManage()) {
                <div class="section">
                  <h3>Tags ({{ communityTags.length }}/50)</h3>
                  <div class="rule-form">
                    <input [(ngModel)]="newTagName" placeholder="Tag name (e.g. Project)" class="form-input tag-name-input">
                    <select [(ngModel)]="newTagColor" class="form-input tag-color-input">
                      <option value="#3B82F6">Blue</option>
                      <option value="#8B5CF6">Purple</option>
                      <option value="#22C55E">Green</option>
                      <option value="#F97316">Orange</option>
                      <option value="#EF4444">Red</option>
                      <option value="#EC4899">Pink</option>
                      <option value="#64748B">Grey</option>
                    </select>
                    <button class="btn-primary btn-sm" (click)="createTag()" [disabled]="creatingTag">Add tag</button>
                  </div>
                  @if (communityTags.length > 0) {
                    <div class="rules-list rules-list--spaced">
                      @for (t of communityTags; track t) {
                        <div class="rule rule--tag">
                          <div class="rule-body">
                            <span class="rule-swatch" [style.background-color]="t.color"></span>
                            <strong [style.color]="t.color">{{ t.name }}</strong>
                          </div>
                          <button class="rule-remove" (click)="deleteTag(t.id)">&times;</button>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
              @if (canInvite()) {
                <div class="section">
                  <h3>Invite links</h3>
                  <div class="form-group">
                    <label>Expires in (optional)</label>
                    <select [(ngModel)]="newLinkExpires" class="form-input">
                      <option value="">Never</option>
                      <option value="3600">1 hour</option>
                      <option value="86400">24 hours</option>
                      <option value="604800">7 days</option>
                      <option value="2592000">30 days</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label>Max uses (optional)</label>
                    <input type="number" [(ngModel)]="newLinkMaxUses" placeholder="Unlimited" class="form-input">
                  </div>
                  <button class="btn-primary btn-sm" (click)="createInviteLink()" [disabled]="creatingLink">Generate link</button>
                  @if (inviteLinks.length > 0) {
                    <div class="invite-links">
                      @for (l of inviteLinks; track l) {
                        <div class="invite-link">
                          <code>{{ getInviteUrl(l.code) }}</code>
                          <span class="link-stats">{{ l.useCount }}{{ l.maxUses ? '/' + l.maxUses : '' }} uses</span>
                          <span class="link-status" [class.active]="l.active" [class.revoked]="!l.active">{{ l.active ? 'Active' : 'Revoked' }}</span>
                          @if (l.active) {
                            <button class="btn-danger btn-sm" (click)="revokeLink(l.id)">Revoke</button>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>
              }
              @if (community.role === 'OWNER') {
                <div class="section">
                  <h3>Transfer ownership</h3>
                  <div class="form-group">
                    <label>Select new owner</label>
                    <select [(ngModel)]="transferTargetId" class="form-input">
                      <option value="">Choose a member...</option>
                      @for (m of members; track m) {
                        <option [value]="m.userId" [disabled]="m.role === 'OWNER'">&#64;{{ m.username }} ({{ m.role | sentenceCase }})</option>
                      }
                    </select>
                  </div>
                  <button class="btn-danger" (click)="transferOwnership()" [disabled]="!transferTargetId">Transfer ownership</button>
                </div>
              }
              @if (canManage()) {
                <div class="section">
                  <h3>Banned users</h3>
                  @if (bans.length === 0) {
                    <div class="empty-section">No banned users.</div>
                  }
                  @if (bans.length > 0) {
                    <div class="ban-list">
                      @for (b of bans; track b) {
                        <div class="ban-item">
                          <div class="ban-info">
                            <span>&#64;{{ b.username }}</span>
                            @if (b.reason) {
                              <span class="ban-reason">{{ b.reason }}</span>
                            }
                            @if (b.expiresAt && b.active) {
                              <span class="ban-expires">Expires {{ b.expiresAt | date:'short' }}</span>
                            }
                            @if (!b.active) {
                              <span class="ban-expires expired">Expired</span>
                            }
                          </div>
                          @if (b.active) {
                            <button class="btn-sm btn-secondary" (click)="unbanMember(b.userId)">Unban</button>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>
              }
              @if (canManage()) {
                <div class="section">
                  <h3>Moderation log</h3>
                  @if (modLog.length === 0) {
                    <div class="empty-section">No moderation events.</div>
                  }
                  @if (modLog.length > 0) {
                    <div class="mod-log-list">
                      @for (l of modLog; track l) {
                        <div class="mod-log-item">
                          <span class="mod-action-tag" [class.banned]="l.action === 'MEMBER_BANNED'" [class.unbanned]="l.action === 'MEMBER_UNBANNED'" [class.removed]="l.action === 'MEMBER_REMOVED'" [class.role]="l.action === 'ROLE_CHANGED'">{{ l.action }}</span>
                          <span class="mod-log-details">{{ l.details }}</span>
                          <span class="mod-log-actor">by &#64;{{ l.actorUsername }}</span>
                          <span class="mod-log-time">{{ l.createdAt | date:'short' }}</span>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
              @if (community.role === 'OWNER') {
                <div class="section">
                  <h3 class="danger-zone">Danger zone</h3>
                  <p class="text-muted">Delete this community permanently. This cannot be undone.</p>
                  <button class="btn-danger" (click)="deleteCommunity()">Delete community</button>
                </div>
              }
            </div>
          }
        </div>
      }
    </div>

    @if (showBanModal) {
      <div class="modal-backdrop" appOverlay (appOverlayClose)="closeBanModal()" (click)="closeBanModal()">
        <div class="modal" (click)="$event.stopPropagation()">
          <h3>Ban &#64;{{ banTarget?.username }}</h3>
          <div class="form-group">
            <label>Reason (optional)</label>
            <input [(ngModel)]="banReason" placeholder="Why is this user being banned?" class="form-input">
          </div>
          <div class="form-group">
            <label>Duration</label>
            <select [(ngModel)]="banDuration" class="form-input">
              <option value="">Permanent</option>
              <option value="86400">24 hours</option>
              <option value="604800">7 days</option>
              <option value="2592000">30 days</option>
            </select>
          </div>
          <div class="modal-actions">
            <button class="btn-secondary" (click)="closeBanModal()">Cancel</button>
            <button class="btn-danger" (click)="confirmBan()" [disabled]="banning">Ban</button>
          </div>
        </div>
      </div>
    }

    @if (showInviteModal) {
      <div class="modal-backdrop" appOverlay (appOverlayClose)="showInviteModal = false" (click)="showInviteModal = false">
        <div class="modal" (click)="$event.stopPropagation()">
          <h3>Invite user</h3>
          <div class="form-group">
            <input [(ngModel)]="inviteUsername" placeholder="Enter username" class="form-input" (input)="searchUserForInvite()">
            @if (userSearchResults.length > 0) {
              <div class="user-search-results">
                @for (u of userSearchResults; track u) {
                  <div class="user-search-item" (click)="selectUserForInvite(u)">
                    <span>&#64;{{ u.username }}</span>
                  </div>
                }
              </div>
            }
          </div>
          @if (selectedInviteUser) {
            <div class="selected-user">
              <span>Invite &#64;{{ selectedInviteUser.username }}</span>
            </div>
          }
          <div class="modal-actions">
            <button class="btn-secondary" (click)="showInviteModal = false">Cancel</button>
            <button class="btn-primary" (click)="sendInvite()" [disabled]="!selectedInviteUser">Send invite</button>
          </div>
        </div>
      </div>
    }

    <!-- Avatar Crop Modal -->
    @if (showAvatarCrop) {
      <div class="modal-backdrop" appOverlay (appOverlayClose)="cancelAvatarCrop()">
        <div class="modal crop-modal" (click)="$event.stopPropagation()">
          <h3>Adjust community avatar</h3>
          <div class="crop-area">
            <image-cropper
              [imageChangedEvent]="avatarChangedEvent"
              [maintainAspectRatio]="true"
              [aspectRatio]="1 / 1"
              format="jpeg"
              [transform]="avatarTransform"
              (imageCropped)="avatarCropped($event)"
              (loadImageFailed)="avatarLoadFailed()">
            </image-cropper>
          </div>
          <div class="zoom-control">
            <label>Zoom</label>
            <input type="range" min="1" max="3" step="0.1" [(ngModel)]="avatarScale" (ngModelChange)="updateAvatarScale()">
          </div>
          <div class="modal-actions">
            <button class="btn-secondary" (click)="cancelAvatarCrop()">Cancel</button>
            <button class="btn-primary" (click)="saveAvatarCrop()" [disabled]="saving">{{ saving ? 'Saving...' : 'Save' }}</button>
          </div>
        </div>
      </div>
    }

    <!-- Banner Crop Modal -->
    @if (showBannerCrop) {
      <div class="modal-backdrop" appOverlay (appOverlayClose)="cancelBannerCrop()">
        <div class="modal crop-modal" (click)="$event.stopPropagation()">
          <h3>Adjust community banner</h3>
          <div class="crop-area crop-area--banner">
            <image-cropper
              [imageChangedEvent]="bannerChangedEvent"
              [maintainAspectRatio]="true"
              [aspectRatio]="16 / 9"
              format="jpeg"
              [transform]="bannerTransform"
              (imageCropped)="bannerCropped($event)"
              (loadImageFailed)="bannerLoadFailed()">
            </image-cropper>
          </div>
          <div class="zoom-control">
            <label>Zoom</label>
            <input type="range" min="1" max="3" step="0.1" [(ngModel)]="bannerScale" (ngModelChange)="updateBannerScale()">
          </div>
          <div class="modal-actions">
            <button class="btn-secondary" (click)="cancelBannerCrop()">Cancel</button>
            <button class="btn-primary" (click)="saveBannerCrop()" [disabled]="saving">{{ saving ? 'Saving...' : 'Save' }}</button>
          </div>
        </div>
      </div>
    }
    `,
    styles: [`
    .container { max-width: var(--container-max-width); margin: var(--sp-xl) auto; padding: 0 var(--sp-md); }
    .back-link { color: var(--signal); text-decoration: none; font-size: var(--fs-sm); display: inline-block; margin-bottom: var(--sp-md); }
    .back-link:hover { opacity: 0.8; }
    .loading { text-align: center; color: var(--muted); padding: var(--sp-xl); }
    .error-message { background: var(--danger-surface); color: var(--danger); padding: var(--sp-sm) var(--sp-md); margin-bottom: var(--sp-md); font-size: var(--fs-sm); }
    .banner { width: 100%; height: 200px; overflow: hidden; margin-bottom: var(--sp-md); border-radius: var(--r-soft); position: relative; }
    .banner--empty { background: var(--hover); border: 1px solid var(--rule); }
    .banner-fallback { width: 100%; height: 100%; }
    .banner-img { width: 100%; height: 100%; object-fit: cover; }
    .branding-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-lg); }
    .branding-item { display: flex; flex-direction: column; gap: var(--sp-sm); }
    .branding-item label { font-size: var(--fs-sm); font-weight: 500; color: var(--muted); }
    .branding-preview { display: flex; align-items: center; justify-content: center; padding: var(--sp-md); background: var(--surface); border: 1px solid var(--rule); border-radius: var(--r-soft); min-height: 120px; }
    .branding-preview--banner { min-height: 80px; }
    .branding-actions { display: flex; gap: var(--sp-sm); }
    .banner-preview-img { max-width: 100%; max-height: 80px; object-fit: cover; border-radius: var(--r-soft); }
    .banner-preview-fallback { width: 100%; height: 60px; background: var(--hover); border: 1px solid var(--rule); border-radius: var(--r-soft); }
    .avatar-img-lg { width: 96px; height: 96px; border-radius: var(--r-round); object-fit: cover; }
    .crop-modal { max-width: 520px; }
    .crop-area { width: 100%; height: 350px; background: var(--scrim); border-radius: var(--r-soft); overflow: hidden; display: flex; align-items: center; justify-content: center; }
    .crop-area--banner { height: 220px; }
    .zoom-control { display: flex; align-items: center; gap: var(--sp-md); margin-top: var(--sp-sm); }
    .zoom-control label { font-size: var(--fs-sm); color: var(--muted); font-weight: 500; min-width: 40px; }
    .zoom-control input { flex: 1; accent-color: var(--ink); max-width: 300px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: var(--sp-sm); gap: var(--sp-md); flex-wrap: wrap; }
    .header-left { display: flex; align-items: center; gap: var(--sp-md); }
    .header h1 { margin: 0; font-size: var(--fs-xl); color: var(--ink); }
    .header-meta { display: flex; gap: var(--sp-sm); align-items: center; margin-top: var(--sp-xs); flex-wrap: wrap; }
.community-slug { font-size: var(--fs-sm); color: var(--muted); margin: var(--sp-xs) 0; }
    .stat { font-size: var(--fs-sm); color: var(--muted); }
    .meta-text { font-size: var(--fs-sm); color: var(--muted); margin: 0 0 var(--sp-md); }
    .actions { display: flex; gap: var(--sp-sm); flex-shrink: 0; }
    .avatar { width: 64px; height: 64px; border-radius: var(--r-round); overflow: hidden; flex-shrink: 0; position: relative; }
    .avatar-img { width: 100%; height: 100%; object-fit: cover; }
    .avatar-fallback { display: flex; align-items: center; justify-content: center; background: var(--signal); color: var(--on-signal); font-size: var(--fs-xl); font-weight: 700; }
    .avatar-lg { width: 96px; height: 96px; font-size: var(--fs-2xl); }
    .badge { font-size: var(--fs-xs); padding: var(--sp-xs) var(--sp-sm); font-weight: 500; border: 1px solid var(--rule); }
    .badge.public { color: var(--muted); }
    .badge.restricted { color: var(--ink); }
    .badge.private { color: var(--ink); border-color: var(--ink); }
    .role-badge { font-size: var(--fs-xs); padding: var(--sp-xs) var(--sp-sm); font-weight: 500; background: var(--surface); color: var(--signal); border: 1px solid var(--rule); }
    .description { color: var(--muted); margin: var(--sp-sm) 0; }
    .tabs { display: flex; gap: 0; border-bottom: 1px solid var(--rule); margin-bottom: var(--sp-md); overflow-x: auto; -webkit-overflow-scrolling: touch; }
    .tabs button { padding: var(--sp-sm) var(--sp-md); font-size: var(--fs-sm); font-weight: 500; cursor: pointer; border-bottom: 2px solid transparent; transition: border-color 0.15s; color: var(--muted); background: none; white-space: nowrap; }
    .tabs button.active { color: var(--signal); border-bottom-color: var(--signal); }
    .tabs button:hover { color: var(--ink); }
    .tab-content { display: flex; flex-direction: column; gap: var(--sp-lg); }
    .context-column { display: none; }
    /* ≥1280: posts keep the reading column, About sits beside them; the tab goes (R-13). */
    @media (min-width: 1280px) {
      .container { max-width: calc(var(--container-feed) + var(--sidebar-width) + var(--sp-xl)); }
      .with-context.has-context {
        display: grid;
        grid-template-columns: minmax(0, var(--container-feed)) var(--sidebar-width);
        column-gap: var(--sp-xl);
        align-items: start;
      }
      .with-context.has-context > .context-column {
        display: block;
        position: sticky;
        top: calc(var(--header-height) + var(--safe-top) + var(--sp-lg));
        overflow-wrap: anywhere;
      }
      .context-column h3 { margin: 0 0 var(--sp-xs); font-size: var(--fs-base); }
      .context-meta { margin: 0 0 var(--sp-md); color: var(--muted); font-size: var(--fs-sm); }
      .tab-about { display: none; }
    }
    .section h3 { margin: 0 0 var(--sp-md); font-size: var(--fs-base); font-weight: 600; color: var(--ink); }
    .empty-section { color: var(--muted); font-size: var(--fs-sm); padding: var(--sp-sm) 0; }
    .rules-list { display: flex; flex-direction: column; gap: var(--sp-sm); }
.rules-list--spaced { margin-top: var(--sp-md); }
.rule.rule--tag { align-items: center; justify-content: space-between; padding: var(--sp-sm) var(--sp-md); background: var(--surface); border-bottom: none; border-radius: var(--r-soft); margin-bottom: var(--sp-sm); }
.rule-body { display: flex; align-items: center; gap: var(--sp-sm); }
.rule-swatch { width: 12px; height: 12px; border-radius: var(--r-round); display: inline-block; }
.rule-remove { border: none; background: transparent; color: var(--danger); font-size: var(--fs-lg); padding: var(--sp-xs) var(--sp-sm); cursor: pointer; }
.rule-form .tag-name-input { flex: 2; }
.rule-form .tag-color-input { flex: 1; }
    .rule { display: flex; gap: var(--sp-sm); align-items: flex-start; padding: var(--sp-sm) 0; border-bottom: 1px solid var(--rule); }
    .rule:last-child { border-bottom: none; }
    .rule-num { color: var(--muted); font-weight: 500; min-width: 1.5rem; }
    .rule strong { font-size: var(--fs-sm); }
    .rule p { margin: var(--sp-xs) 0 0; font-size: var(--fs-sm); color: var(--muted); }
    .member-toolbar { display: flex; gap: var(--sp-sm); margin-bottom: var(--sp-md); flex-wrap: wrap; }
    .search-input { flex: 1; min-width: 160px; padding: var(--sp-sm); border: 1px solid var(--rule); background: var(--paper); color: var(--ink); font-size: var(--fs-sm); }
    .filter-select { padding: var(--sp-sm); border: 1px solid var(--rule); background: var(--paper); color: var(--ink); font-size: var(--fs-sm); }
    .member-list { display: flex; flex-direction: column; gap: var(--sp-xs); }
    .member { display: flex; justify-content: space-between; align-items: center; padding: var(--sp-sm); background: var(--surface); }
    .member:hover { background: var(--hover); }
    .member-info { display: flex; align-items: center; gap: var(--sp-sm); }
    .member-avatar { width: 32px; height: 32px; border-radius: var(--r-round); overflow: hidden; flex-shrink: 0; }
    .member-avatar-img { width: 100%; height: 100%; object-fit: cover; }
    .member-avatar-fallback { display: flex; align-items: center; justify-content: center; background: var(--signal); color: var(--on-signal); font-size: var(--fs-sm); font-weight: 600; }
    .member-username { font-weight: 500; font-size: var(--fs-sm); color: var(--ink); margin-right: var(--sp-sm); }
    .member-actions { display: flex; gap: var(--sp-sm); align-items: center; }
    .role-tag { font-size: var(--fs-xs); padding: var(--sp-xs) var(--sp-sm); font-weight: 500; border: 1px solid var(--rule); }
    .role-tag.owner { border-color: var(--danger); color: var(--danger); }
    .role-tag.admin { border-color: var(--signal); color: var(--signal); }
    .role-tag.mod { border-color: var(--success); color: var(--success); }
    .role-select { padding: var(--sp-xs) var(--sp-sm); font-size: var(--fs-sm); border: 1px solid var(--rule); background: var(--paper); color: var(--ink); }
    .request-list { display: flex; flex-direction: column; gap: var(--sp-sm); }
    .request { display: flex; justify-content: space-between; align-items: center; padding: var(--sp-sm); background: var(--surface); font-size: var(--fs-sm); }
    .request-actions { display: flex; gap: var(--sp-sm); }
    .invite-list { display: flex; flex-direction: column; gap: var(--sp-sm); }
    .invite { display: flex; justify-content: space-between; align-items: center; padding: var(--sp-sm); background: var(--surface); font-size: var(--fs-sm); }
    .invite-status { font-size: var(--fs-sm); color: var(--muted); }
    .form-group { margin-bottom: var(--sp-md); }
    .form-group label { display: block; margin-bottom: var(--sp-xs); font-size: var(--fs-sm); font-weight: 500; color: var(--muted); }
    .form-input { width: 100%; padding: var(--sp-sm); border: 1px solid var(--rule); background: var(--paper); color: var(--ink); font-size: var(--fs-sm); box-sizing: border-box; }
    .form-input:focus { border-color: var(--signal); }
    .file-input { font-size: var(--fs-sm); margin-top: var(--sp-xs); }
    .avatar-upload { display: flex; align-items: center; gap: var(--sp-md); }
    .btn-primary { padding: var(--sp-sm) var(--sp-md); background: var(--signal); color: var(--on-signal); font-size: var(--fs-sm); font-weight: 600; }
    .btn-primary:hover { background: var(--signal-strong); }
    .btn-primary:disabled { opacity: 0.5; }
    .btn-secondary { padding: var(--sp-sm) var(--sp-md); background: var(--surface); color: var(--ink); font-size: var(--fs-sm); border: 1px solid var(--rule); }
    .btn-danger { padding: var(--sp-sm) var(--sp-md); background: var(--danger); color: var(--on-danger); font-size: var(--fs-sm); font-weight: 600; }
    .btn-danger-outline { padding: var(--sp-sm) var(--sp-md); background: none; color: var(--danger); font-size: var(--fs-sm); border: 1px solid var(--danger); }
    .btn-sm { padding: var(--sp-xs) var(--sp-sm); font-size: var(--fs-sm); }
    .btn-success { background: var(--success-strong); color: var(--paper); }
    .text-muted { color: var(--muted); font-size: var(--fs-sm); }
    .danger-zone { color: var(--danger); }
    .invite-links { display: flex; flex-direction: column; gap: var(--sp-sm); margin-top: var(--sp-md); }
    .invite-link { display: flex; align-items: center; gap: var(--sp-sm); padding: var(--sp-sm); background: var(--surface); font-size: var(--fs-sm); flex-wrap: wrap; }
    .invite-link code { font-size: var(--fs-sm); color: var(--signal); word-break: break-all; flex: 1; }
    .link-stats { color: var(--muted); font-size: var(--fs-sm); }
    .link-status { font-size: var(--fs-xs); padding: var(--sp-xs); }
    .link-status.active { color: var(--success); }
    .link-status.revoked { color: var(--danger); }
    .rule-form { display: flex; gap: var(--sp-sm); margin-bottom: var(--sp-md); flex-wrap: wrap; }
    .rule-form input { flex: 1; min-width: 120px; }
    .modal-backdrop { position: fixed; inset: 0; background: var(--scrim); display: flex; justify-content: center; align-items: center; z-index: 1000; }
    .modal { background: var(--paper); padding: var(--sp-lg); min-width: 360px; max-width: 90vw; }
    .modal h3 { margin: 0 0 var(--sp-md); }
    .modal-actions { display: flex; justify-content: flex-end; gap: var(--sp-sm); margin-top: var(--sp-md); }
    .selected-user { padding: var(--sp-sm); background: var(--surface); font-size: var(--fs-sm); }
    .user-search-results { border: 1px solid var(--rule); border-top: none; max-height: 160px; overflow-y: auto; }
    .user-search-item { padding: var(--sp-sm); cursor: pointer; font-size: var(--fs-sm); }
    .user-search-item:hover { background: var(--hover); }
    .member-actions-inner { display: inline-flex; gap: var(--sp-xs); align-items: center; }
    .ban-list { display: flex; flex-direction: column; gap: var(--sp-sm); }
    .ban-item { display: flex; justify-content: space-between; align-items: center; padding: var(--sp-sm); background: var(--surface); font-size: var(--fs-sm); }
    .ban-info { display: flex; flex-direction: column; gap: var(--sp-xs); }
    .ban-reason { color: var(--muted); font-size: var(--fs-sm); }
    .ban-expires { font-size: var(--fs-xs); color: var(--muted); }
    .ban-expires.expired { color: var(--danger); }
    .mod-log-list { display: flex; flex-direction: column; gap: var(--sp-xs); }
    .mod-log-item { display: flex; gap: var(--sp-sm); align-items: center; padding: var(--sp-xs) var(--sp-sm); background: var(--surface); font-size: var(--fs-sm); flex-wrap: wrap; }
    .mod-action-tag { font-size: var(--fs-xs); padding: var(--sp-xs); font-weight: 500; }
    .mod-action-tag.banned { color: var(--danger); border: 1px solid var(--danger); }
    .mod-action-tag.unbanned { color: var(--success); border: 1px solid var(--success); }
    .mod-action-tag.removed { color: var(--danger); border: 1px solid var(--danger); }
    .mod-action-tag.role { color: var(--signal); border: 1px solid var(--signal); }
    .mod-log-details { flex: 1; min-width: 120px; }
    .mod-log-actor { color: var(--muted); white-space: nowrap; }
    .mod-log-time { color: var(--muted); font-size: var(--fs-xs); white-space: nowrap; }
    .analytics-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: var(--sp-md); }
    .analytics-card { display: flex; flex-direction: column; align-items: center; padding: var(--sp-md); background: var(--surface); }
    .analytics-value { font-size: var(--fs-2xl); font-weight: 700; color: var(--signal); }
    .analytics-label { font-size: var(--fs-label); color: var(--muted); margin-top: var(--sp-xs); }

    .member-menu-container { position: relative; display: inline-block; }
    .member-menu-trigger { background: transparent; border: none; color: var(--muted); cursor: pointer; padding: var(--sp-sm); border-radius: var(--r-round); display: flex; align-items: center; justify-content: center; transition: background-color 0.15s, color 0.15s; width: 36px; height: 36px; }
    .member-menu-trigger:hover { background-color: var(--hover); color: var(--ink); }
    .member-dropdown { position: absolute; top: 100%; right: 0; margin-top: var(--sp-sm); background: var(--surface); border: 1px solid var(--rule); border-radius: var(--r-soft); box-shadow: var(--shadow-overlay); width: 240px; z-index: 1000; overflow: hidden; display: flex; flex-direction: column; padding: var(--sp-sm) 0; }
    .member-dropdown .menu-item { display: flex; align-items: center; gap: var(--sp-md); width: 100%; padding: var(--sp-md) var(--sp-lg); background: transparent; border: none; color: var(--ink); font-size: var(--fs-base); font-weight: 500; text-align: left; cursor: pointer; text-decoration: none; transition: background-color 0.1s; }
    .member-dropdown .menu-item:hover:not(.disabled) { background-color: var(--hover); }
    .member-dropdown .menu-item.disabled { opacity: 0.5; cursor: not-allowed; }
    .member-dropdown .text-danger { color: var(--danger); }
    .member-dropdown .text-danger:hover { background-color: var(--danger-surface); }
    .member-dropdown .menu-divider { height: 1px; background-color: var(--rule); margin: var(--sp-sm) 0; }

    .post-type-filters { display: flex; gap: var(--sp-sm); margin-bottom: var(--sp-lg); flex-wrap: wrap; }
    .filter-pill { padding: var(--sp-xs) var(--sp-md); border-radius: var(--r-round); background: var(--surface); border: 1px solid var(--rule); color: var(--muted); font-size: var(--fs-sm); font-weight: 600; cursor: pointer; transition: background-color 0.15s, color 0.15s; }
    .filter-pill:hover { background: var(--hover); color: var(--ink); }
    .filter-pill.active { background: var(--signal); color: var(--on-signal); border-color: var(--signal); }

    @media (max-width: 767px) {
      .container { margin: var(--sp-md) auto; }
      .banner { height: 100px; }
      .header { flex-direction: column; align-items: center; gap: var(--sp-sm); }
      .header-left {
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: var(--sp-xs);
        margin-top: calc(var(--sp-xl) * -1);
      }
      .header h1 { font-size: var(--fs-lg); margin-top: 0; }
      .header-meta { justify-content: center; font-size: var(--fs-xs); }
      .community-slug { display: none; }
      .description { text-align: center; }
      .meta-text { text-align: center; }
      .actions { width: 100%; flex-direction: column; gap: var(--sp-sm); margin-top: var(--sp-sm); }
      .actions .btn-primary,
      .actions .btn-secondary,
      .actions .btn-danger-outline { width: 100%; text-align: center; }

      .tabs { overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; -ms-overflow-style: none; }
      .tabs::-webkit-scrollbar { display: none; }
      .tabs button { min-width: 72px; font-size: var(--fs-sm); padding: var(--sp-sm) var(--sp-md); }

      .post-type-filters { flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; -ms-overflow-style: none; gap: var(--sp-xs); }
      .post-type-filters::-webkit-scrollbar { display: none; }
      .tag-filters { flex-wrap: nowrap !important; overflow-x: auto; -webkit-overflow-scrolling: touch; }
      /* chips keep their size; the row scrolls instead (W5-02) */
      .post-type-filters > *, .tag-filters > * { flex-shrink: 0; }


      .member { flex-wrap: nowrap; padding: var(--sp-sm); }
      .member-avatar { width: 36px; height: 36px; }
      .member-avatar-img { width: 36px; height: 36px; }
      .member-avatar-fallback { width: 36px; height: 36px; font-size: var(--fs-sm); }
      .member-toolbar { flex-direction: column; }
      .search-input { min-width: auto; width: 100%; }

      .branding-grid { grid-template-columns: 1fr; }
      .rule-form { flex-direction: column; gap: var(--sp-sm); }
      .rule-form input { width: 100%; min-width: auto; }
      .avatar-lg { width: 72px; height: 72px; font-size: var(--fs-2xl); }
      .avatar-img-lg { width: 72px; height: 72px; }

      .modal { min-width: auto; width: calc(100% - 2rem); max-width: 100%; padding: var(--sp-md); }
      .crop-area { height: 250px; }
      .crop-area--banner { height: 160px; }

      .ban-item { flex-wrap: wrap; gap: var(--sp-sm); }
      .invite-link { flex-direction: column; align-items: flex-start; gap: var(--sp-sm); }
      .mod-log-item { flex-wrap: wrap; }
      .analytics-grid { grid-template-columns: repeat(2, 1fr); }
      .analytics-value { font-size: var(--fs-xl); }
    }

    .meta-text { display: flex; flex-direction: column; justify-content: center; line-height: 1.2; }
    .avatar-initials { font-size: var(--fs-base); }

  `]
})
export class CommunityDetailComponent implements OnInit {
  /** Readable text on a selected tag chip, which is filled with the tag's own colour. */
  tagTextColor(color: string | null | undefined): string {
    return color && /^#[0-9a-f]{6}$/i.test(color) ? textOn(color) : 'var(--ink)';
  }

  community: CommunityResponse | null = null;
  members: CommunityMemberResponse[] = [];
  filteredMembers: CommunityMemberResponse[] = [];
  invites: InviteResponse[] = [];
  rules: CommunityRuleResponse[] = [];
  joinRequests: JoinRequestResponse[] = [];
  inviteLinks: InviteLinkResponse[] = [];
  myJoinRequest: JoinRequestResponse | null = null;
  loading = false;
  error = '';
  loadedImages = new Set<string>();

  onImageLoaded(url: string): void {
    this.loadedImages.add(url);
  }

  isImageLoaded(url: string): boolean {
    return this.loadedImages.has(url);
  }
  saving = false;
  creatingLink = false;
  activeTab: 'about' | 'posts' | 'members' | 'settings' | 'analytics' = 'posts';
  memberSearch = '';
  memberRoleFilter = '';
  selectedPostTypeFilter = '';
  selectedTagIdFilter: string | null = null;
  communityTags: CommunityTagResponse[] = [];
  newTagName = '';
  newTagColor = '#3B82F6';
  creatingTag = false;
  currentUserId = '';
  bans: BanResponse[] = [];
  modLog: ModLogResponse[] = [];
  openMemberMenuId: string | null = null;
  showBanModal = false;
  banTarget: CommunityMemberResponse | null = null;
  banReason = '';
  banDuration = '';
  banning = false;
  analytics: CommunityAnalyticsResponse = { totalMembers: 0, totalPosts: 0, totalComments: 0, activeAuthors: 0 };

  posts: FeedPostResponse[] = [];
  postsLoading = false;
  postsPage = 0;
  postsLoadingMore = false;
  postsTotalPages = 0;

  editName = '';
  editDescription = '';
  editVisibility = 'PUBLIC';
  editAvatarUrl = '';
  editBannerUrl = '';

  showAvatarCrop = false;
  avatarChangedEvent: any = null;
  avatarCroppedBlob: Blob | null | undefined = null;
  avatarScale = 1;
  avatarTransform = { scale: 1 };

  showBannerCrop = false;
  bannerChangedEvent: any = null;
  bannerCroppedBlob: Blob | null | undefined = null;
  bannerScale = 1;
  bannerTransform = { scale: 1 };

  newRuleTitle = '';
  newRuleDesc = '';

  newLinkExpires = '';
  newLinkMaxUses: number | null = null;

  showInviteModal = false;
  inviteUsername = '';
  userSearchResults: any[] = [];
  selectedInviteUser: any = null;

  transferTargetId = '';

  private communityId = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private communityService: CommunityService,
    private userService: UserService,
    private authService: AuthService,
    private postService: PostService,
    private toastService: ToastService,
    private anonymousBrowsingService: AnonymousBrowsingService,
    private http: HttpClient,
    private seoService: SeoService
  ) {}

  ngOnInit(): void {
    const code = this.route.snapshot.paramMap.get('code');
    const id = this.route.snapshot.paramMap.get('id');
    const slug = this.route.snapshot.paramMap.get('slug');

    if (code) {
      this.communityService.joinByLink(code).subscribe({
        next: () => this.router.navigate(['/communities']),
        error: (err) => {
          this.error = err.error?.error || 'Invalid or expired invite link.';
          this.loading = false;
        }
      });
      return;
    }

    this.authService.currentUser$.subscribe(user => {
      if (user) this.currentUserId = user.id;
    });

    if (id) {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (uuidRegex.test(id)) {
        this.communityId = id;
        this.loadCommunity();
      } else {
        this.router.navigate(['/c', id], { replaceUrl: true });
      }
    } else if (slug) {
      this.loadCommunityBySlug(slug);
    } else {
      this.error = 'Community not found.';
    }
  }

  toggleMemberMenu(m: CommunityMemberResponse, event: Event): void {
    event.stopPropagation();
    this.openMemberMenuId = this.openMemberMenuId === m.userId ? null : m.userId;
  }

  closeMemberMenu(): void {
    this.openMemberMenuId = null;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    this.closeMemberMenu();
  }

  @HostListener('document:keydown.escape')
  onEscapePress(): void {
    this.closeMemberMenu();
  }

  getRoleRank(role: string | undefined): number {
    if (!role) return 0;
    if (role === 'OWNER') return 4;
    if (role === 'ADMIN') return 3;
    if (role === 'MOD') return 2;
    if (role === 'MEMBER') return 1;
    return 0;
  }

  canRemoveMember(m: CommunityMemberResponse): boolean {
    if (!this.community || !this.canManage()) return false;
    if (m.userId === this.currentUserId) return false;
    return this.getRoleRank(this.community.role) > this.getRoleRank(m.role);
  }

  canBanMember(m: CommunityMemberResponse): boolean {
    if (!this.community || !this.canManage()) return false;
    if (m.userId === this.currentUserId) return false;
    return this.getRoleRank(this.community.role) > this.getRoleRank(m.role);
  }

  canPromoteMember(m: CommunityMemberResponse, newRole: 'ADMIN' | 'MOD' | 'MEMBER'): boolean {
    if (!this.community || !this.canManage()) return false;
    if (m.userId === this.currentUserId) return false;
    if (m.role === 'OWNER') return false;
    if (m.role === newRole) return false;

    const myRank = this.getRoleRank(this.community.role);
    const targetRank = this.getRoleRank(m.role);
    const newRank = this.getRoleRank(newRole);

    return myRank > targetRank && myRank > newRank;
  }

  onPromoteRequested(event: { targetMember: CommunityMemberResponse; newRole: 'ADMIN' | 'MOD' | 'MEMBER' }): void {
    this.demoteOrPromoteMember(event.targetMember, event.newRole);
  }

  onRemoveRequested(event: CommunityMemberResponse): void {
    this.removeMember(event);
  }

  onBanRequested(event: CommunityMemberResponse): void {
    this.openBanModal(event);
  }

  onCloseMenuRequested(): void {
    this.closeMemberMenu();
  }

  loadCommunity(): void {
    this.loading = true;
    this.error = '';
    this.communityService.getById(this.communityId).subscribe({
      next: (community) => {
        this.community = community;
        this.editName = community.name;
        this.editDescription = community.description || '';
        this.editVisibility = community.visibility;
        this.editAvatarUrl = community.avatarUrl || '';
        this.editBannerUrl = community.bannerUrl || '';
        this.loading = false;

        // Redirect to the canonical /c/:slug URL
        this.router.navigate(['/c', community.slug], { replaceUrl: true });

        this.onCommunityLoaded();
      },
      error: () => {
        this.error = 'Could not load community.';
        this.loading = false;
      }
    });
  }

  loadCommunityBySlug(slug: string): void {
    this.loading = true;
    this.error = '';
    this.communityService.getBySlug(slug).subscribe({
      next: (community) => {
        this.community = community;
        this.communityId = community.id;
        this.editName = community.name;
        this.editDescription = community.description || '';
        this.editVisibility = community.visibility;
        this.editAvatarUrl = community.avatarUrl || '';
        this.editBannerUrl = community.bannerUrl || '';
        this.loading = false;

        this.onCommunityLoaded();
      },
      error: () => {
        this.error = 'Could not load community.';
        this.loading = false;
      }
    });
  }

  onCommunityLoaded(): void {
    if (this.community) {
      this.seoService.updateMeta(
        `${this.community.name} | Vayam`,
        this.community.description || `Join ${this.community.name} on Vayam.`
      );
    }
    this.loadMembers();
    this.loadRules();
    this.loadJoinRequests();
    this.loadInviteLinks();
    this.loadBans();
    this.loadModLog();
    this.loadAnalytics();
    this.loadPosts();
    this.loadCommunityTags();
    if (this.community && this.community.role !== 'NONE') {
      this.loadInvites();
      this.loadMyJoinRequest();
    }
  }

  loadMembers(): void {
    this.communityService.getMembers(this.communityId).subscribe({
      next: (members) => {
        this.members = members;
        this.searchMembers();
      }
    });
  }

  loadInvites(): void {
    if (!this.canManage()) return;
    this.communityService.getInvites(this.communityId).subscribe({
      next: (invites) => this.invites = invites
    });
  }

  loadRules(): void {
    this.communityService.getRules(this.communityId).subscribe({
      next: (rules) => this.rules = rules
    });
  }

  loadJoinRequests(): void {
    if (!this.canManage()) return;
    this.communityService.getJoinRequests(this.communityId).subscribe({
      next: (requests) => this.joinRequests = requests
    });
  }

  loadMyJoinRequest(): void {
    this.communityService.getMyJoinRequest(this.communityId).subscribe({
      next: (req) => this.myJoinRequest = req
    });
  }

  loadInviteLinks(): void {
    if (!this.canInvite()) return;
    this.communityService.getInviteLinks(this.communityId).subscribe({
      next: (links) => this.inviteLinks = links
    });
  }

  loadBans(): void {
    if (!this.canManage()) return;
    this.communityService.getBans(this.communityId).subscribe({
      next: (bans) => this.bans = bans
    });
  }

  loadModLog(): void {
    if (!this.canManage()) return;
    this.communityService.getModLog(this.communityId).subscribe({
      next: (log) => this.modLog = log
    });
  }

  loadAnalytics(): void {
    if (this.community?.role !== 'OWNER' && this.community?.role !== 'ADMIN') return;
    this.communityService.getAnalytics(this.communityId).subscribe({
      next: (a) => this.analytics = a
    });
  }

  loadPosts(append = false): void {
    if (append) this.postsLoadingMore = true;
    else this.postsLoading = true;
    let url = `${environment.apiUrl}/posts/communities/${this.communityId}/posts?page=${this.postsPage}&size=20`;
    if (this.selectedPostTypeFilter) {
      url += `&type=${this.selectedPostTypeFilter}`;
    }
    if (this.selectedTagIdFilter) {
      url += `&tagId=${this.selectedTagIdFilter}`;
    }
    this.http.get<any>(url).subscribe({
      next: (res) => {
        if (append) {
          const seen = new Set(this.posts.map(p => p.id));
          this.posts = [...this.posts, ...res.content.filter((p: FeedPostResponse) => !seen.has(p.id))];
        } else {
          this.posts = res.content;
        }
        this.postsTotalPages = res.totalPages;
        this.postsLoading = false;
        this.postsLoadingMore = false;
      },
      error: () => {
        if (append) this.postsPage--;
        this.postsLoading = false;
        this.postsLoadingMore = false;
      }
    });
  }

  /** Appends the next page instead of replacing the list (R-19). */
  showMorePosts(): void {
    this.postsPage++;
    this.loadPosts(true);
  }

  trackPostById(_: number, post: FeedPostResponse): string {
    return post.id;
  }

  setPostTypeFilter(type: string): void {
    this.selectedPostTypeFilter = type;
    this.postsPage = 0;
    this.loadPosts();
  }

  canCreatePost(): boolean {
    if (!this.community || !this.community.isMember) {
      return false;
    }
    if (this.community.visibility === 'RESTRICTED') {
      return this.community.role === 'OWNER' ||
             this.community.role === 'ADMIN' ||
             this.community.role === 'MOD';
    }
    return true;
  }

  navigateToCreatePost(): void {
    this.router.navigate(['/posts/new'], { queryParams: { communityId: this.communityId } });
  }

  setTagIdFilter(tagId: string | null): void {
    this.selectedTagIdFilter = tagId;
    this.postsPage = 0;
    this.loadPosts();
  }

  loadCommunityTags(): void {
    this.communityService.getTags(this.communityId).subscribe({
      next: (tags) => {
        this.communityTags = tags;
      },
      error: () => {}
    });
  }

  createTag(): void {
    if (!this.newTagName.trim()) return;
    this.creatingTag = true;
    this.communityService.createTag(this.communityId, {
      name: this.newTagName.trim(),
      color: this.newTagColor
    }).subscribe({
      next: (tag) => {
        this.toastService.showSuccess('Tag created.');
        this.newTagName = '';
        this.newTagColor = '#3B82F6';
        this.creatingTag = false;
        this.loadCommunityTags();
      },
      error: (err) => {
        this.toastService.showError(err.error?.message || 'Could not create tag.');
        this.creatingTag = false;
      }
    });
  }

  deleteTag(tagId: string): void {
    if (!confirm('Are you sure you want to delete this tag? Posts using this tag will keep their posts but lose the tag.')) {
      return;
    }
    this.communityService.deleteTag(this.communityId, tagId).subscribe({
      next: () => {
        this.toastService.showSuccess('Tag deleted.');
        this.loadCommunityTags();
        if (this.selectedTagIdFilter === tagId) {
          this.setTagIdFilter(null);
        } else {
          this.loadPosts();
        }
      },
      error: (err) => {
        this.toastService.showError(err.error?.message || 'Could not delete tag.');
      }
    });
  }

  switchToPosts(): void {
    this.activeTab = 'posts';
    if (this.posts.length === 0 && !this.postsLoading) {
      this.loadPosts();
    }
  }

  onPostDeleted(post: FeedPostResponse): void {
    const idx = this.posts.indexOf(post);
    if (idx === -1) return;
    this.posts.splice(idx, 1);

    this.toastService.showUndo('Post deleted.', () => {
      this.posts.splice(idx, 0, post);
    }, () => {
      this.postService.deletePost(post.id).subscribe({
        error: () => {
          this.posts.splice(idx, 0, post);
          this.toastService.showError('Could not delete post.');
        }
      });
    });
  }

  onPostHidden(post: FeedPostResponse): void {
    const idx = this.posts.indexOf(post);
    if (idx === -1) return;
    this.posts.splice(idx, 1);

    this.toastService.showUndo('Post hidden from feed.', () => {
      this.posts.splice(idx, 0, post);
    });
  }

  stopPropagation(event: Event): void {
    event.stopPropagation();
  }

  searchMembers(): void {
    const search = this.memberSearch.toLowerCase();
    const role = this.memberRoleFilter;
    this.filteredMembers = this.members.filter(m => {
      if (search && !m.username.toLowerCase().includes(search)) return false;
      if (role && m.role !== role) return false;
      return true;
    });
  }

  switchToMembers(): void {
    this.activeTab = 'members';
    this.searchMembers();
  }

  canManage(): boolean {
    return this.community?.role === 'OWNER' || this.community?.role === 'ADMIN' || this.community?.role === 'MOD';
  }

  canInvite(): boolean {
    return this.community?.role === 'OWNER' || this.community?.role === 'ADMIN';
  }

  canManageRoles(): boolean {
    return this.community?.role === 'OWNER' || this.community?.role === 'ADMIN';
  }

  joinCommunity(): void {
    this.communityService.join(this.communityId).subscribe({
      next: () => this.loadCommunity(),
      error: (err) => this.error = err.error?.error || 'Could not join.'
    });
  }

  leaveCommunity(): void {
    this.communityService.leave(this.communityId).subscribe({
      next: () => this.router.navigate(['/communities']),
      error: (err) => this.error = err.error?.error || 'Could not leave.'
    });
  }

  deleteCommunity(): void {
    if (!confirm('Delete this community? This cannot be undone.')) return;
    this.communityService.delete(this.communityId).subscribe({
      next: () => this.router.navigate(['/communities']),
      error: (err) => this.error = err.error?.error || 'Could not delete.'
    });
  }

  saveSettings(): void {
    this.saving = true;
    this.error = '';
    this.communityService.update(this.communityId, {
      name: this.editName || undefined,
      description: this.editDescription || undefined,
      visibility: this.editVisibility,
      avatarUrl: this.editAvatarUrl || undefined,
      bannerUrl: this.editBannerUrl || undefined
    }).subscribe({
      next: (c) => {
        this.community = c;
        this.saving = false;
      },
      error: (err) => {
        this.error = err.error?.error || 'Could not save settings.';
        this.saving = false;
      }
    });
  }

  // --- Avatar crop flow ---
  onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) { this.error = 'Unsupported file type.'; input.value = ''; return; }
    if (file.size > 5 * 1024 * 1024) { this.error = 'File exceeds the 5MB limit.'; input.value = ''; return; }
    this.avatarChangedEvent = event;
    this.avatarScale = 1;
    this.avatarTransform = { scale: 1 };
    this.showAvatarCrop = true;
  }

  avatarCropped(event: ImageCroppedEvent): void {
    this.avatarCroppedBlob = event.blob;
  }

  avatarLoadFailed(): void {
    this.error = 'Could not load image for cropping.';
    this.cancelAvatarCrop();
  }

  updateAvatarScale(): void {
    this.avatarTransform = { ...this.avatarTransform, scale: this.avatarScale };
  }

  cancelAvatarCrop(): void {
    this.showAvatarCrop = false;
    this.avatarChangedEvent = null;
    this.avatarCroppedBlob = null;
  }

  async saveAvatarCrop(): Promise<void> {
    if (!this.avatarCroppedBlob) return;
    this.saving = true;
    try {
      const file = new File([this.avatarCroppedBlob], 'avatar.jpg', { type: 'image/jpeg' });
      const formData = new FormData();
      formData.append('file', file);
      formData.append('prefix', 'avatars');
      const res = await this.http.post<{ url: string }>(`${environment.apiUrl}/storage/upload`, formData).toPromise();
      if (res && res.url) {
        this.editAvatarUrl = res.url;
      }
    } catch {
      this.error = 'Could not upload avatar.';
    }
    this.saving = false;
    this.cancelAvatarCrop();
  }

  removeAvatar(): void {
    if (!confirm('Remove community avatar?')) return;
    this.communityService.update(this.communityId, { avatarUrl: '' }).subscribe({
      next: (c) => {
        this.community = c;
        this.editAvatarUrl = c.avatarUrl || '';
      },
      error: (err) => this.error = err.error?.error || 'Could not remove avatar.'
    });
  }

  // --- Banner crop flow ---
  onBannerSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) { this.error = 'Unsupported file type.'; input.value = ''; return; }
    if (file.size > 10 * 1024 * 1024) { this.error = 'File exceeds the 10MB limit.'; input.value = ''; return; }
    this.bannerChangedEvent = event;
    this.bannerScale = 1;
    this.bannerTransform = { scale: 1 };
    this.showBannerCrop = true;
  }

  bannerCropped(event: ImageCroppedEvent): void {
    this.bannerCroppedBlob = event.blob;
  }

  bannerLoadFailed(): void {
    this.error = 'Could not load image for cropping.';
    this.cancelBannerCrop();
  }

  updateBannerScale(): void {
    this.bannerTransform = { ...this.bannerTransform, scale: this.bannerScale };
  }

  cancelBannerCrop(): void {
    this.showBannerCrop = false;
    this.bannerChangedEvent = null;
    this.bannerCroppedBlob = null;
  }

  async saveBannerCrop(): Promise<void> {
    if (!this.bannerCroppedBlob) return;
    this.saving = true;
    try {
      const file = new File([this.bannerCroppedBlob], 'banner.jpg', { type: 'image/jpeg' });
      const formData = new FormData();
      formData.append('file', file);
      formData.append('prefix', 'banners');
      const res = await this.http.post<{ url: string }>(`${environment.apiUrl}/storage/upload`, formData).toPromise();
      if (res && res.url) {
        this.editBannerUrl = res.url;
      }
    } catch {
      this.error = 'Could not upload banner.';
    }
    this.saving = false;
    this.cancelBannerCrop();
  }

  removeBanner(): void {
    if (!confirm('Remove community banner?')) return;
    this.communityService.update(this.communityId, { bannerUrl: '' }).subscribe({
      next: (c) => {
        this.community = c;
        this.editBannerUrl = c.bannerUrl || '';
      },
      error: (err) => this.error = err.error?.error || 'Could not remove banner.'
    });
  }

  addRule(): void {
    if (!this.newRuleTitle.trim()) return;
    this.communityService.createRule(this.communityId, {
      title: this.newRuleTitle.trim(),
      description: this.newRuleDesc.trim() || undefined,
      position: this.rules.length
    }).subscribe({
      next: () => {
        this.newRuleTitle = '';
        this.newRuleDesc = '';
        this.loadRules();
      },
      error: (err) => this.error = err.error?.error || 'Could not add rule.'
    });
  }

  deleteRule(ruleId: string): void {
    this.communityService.deleteRule(this.communityId, ruleId).subscribe({
      next: () => this.loadRules()
    });
  }

  approveRequest(requestId: string): void {
    this.communityService.approveJoinRequest(this.communityId, requestId).subscribe({
      next: () => {
        this.loadJoinRequests();
        this.loadMembers();
      }
    });
  }

  rejectRequest(requestId: string): void {
    this.communityService.rejectJoinRequest(this.communityId, requestId).subscribe({
      next: () => this.loadJoinRequests()
    });
  }

  createInviteLink(): void {
    this.creatingLink = true;
    let expiresAt: string | undefined;
    if (this.newLinkExpires) {
      expiresAt = new Date(Date.now() + parseInt(this.newLinkExpires) * 1000).toISOString();
    }
    this.communityService.createInviteLink(this.communityId, {
      expiresAt,
      maxUses: this.newLinkMaxUses || undefined
    }).subscribe({
      next: () => {
        this.newLinkExpires = '';
        this.newLinkMaxUses = null;
        this.creatingLink = false;
        this.loadInviteLinks();
      },
      error: (err) => {
        this.error = err.error?.error || 'Could not create link.';
        this.creatingLink = false;
      }
    });
  }

  revokeLink(linkId: string): void {
    this.communityService.revokeInviteLink(this.communityId, linkId).subscribe({
      next: () => this.loadInviteLinks()
    });
  }

  getInviteUrl(code: string): string {
    return window.location.origin + '/communities/join/' + code;
  }

  searchUserForInvite(): void {
    const q = this.inviteUsername.trim();
    if (q.length < 2) { this.userSearchResults = []; return; }
    this.userService.searchUsers(q).subscribe({
      next: (results) => {
        this.userSearchResults = results.filter((u: any) =>
          !this.members.some(m => m.userId === u.id)
        );
      }
    });
  }

  selectUserForInvite(user: any): void {
    this.selectedInviteUser = user;
    this.inviteUsername = user.username;
    this.userSearchResults = [];
  }

  sendInvite(): void {
    if (!this.selectedInviteUser) return;
    this.communityService.invite(this.communityId, this.selectedInviteUser.id).subscribe({
      next: () => {
        this.showInviteModal = false;
        this.selectedInviteUser = null;
        this.inviteUsername = '';
        this.loadInvites();
      },
      error: (err) => this.error = err.error?.error || 'Could not send invite.'
    });
  }

  canPromoteAdmin(): boolean {
    return this.community?.role === 'OWNER';
  }

  promoteMember(member: CommunityMemberResponse, newRole: 'ADMIN' | 'MOD'): void {
    if (!confirm(`Promote @${member.username} to ${newRole === 'ADMIN' ? 'Admin' : 'Moderator'}?`)) return;
    this.demoteOrPromoteMember(member, newRole);
  }

  demoteOrPromoteMember(member: CommunityMemberResponse, newRole: 'ADMIN' | 'MOD' | 'MEMBER'): void {
    const action = member.role + ' → ' + newRole;
    if (!confirm(`Change @${member.username} role from ${action}?`)) return;
    this.communityService.updateMemberRole(this.communityId, member.userId, { role: newRole }).subscribe({
      next: () => {
        this.loadMembers();
        this.toastService.showSuccess('Member role updated.');
      },
      error: (err) => {
        this.error = err.error?.error || 'Could not update role.';
        this.toastService.showError('Could not update role.');
      }
    });
  }

  changeMemberRole(member: CommunityMemberResponse, event: Event): void {
    const select = event.target as HTMLSelectElement;
    const newRole = select.value;
    if (!newRole) return;
    const action = member.role + ' → ' + newRole;
    if (!confirm('Change @' + member.username + ' role from ' + action + '?')) {
      select.value = '';
      return;
    }
    this.communityService.updateMemberRole(this.communityId, member.userId, { role: newRole }).subscribe({
      next: () => {
        select.value = '';
        this.loadMembers();
      },
      error: (err) => {
        this.error = err.error?.error || 'Could not update role.';
        select.value = '';
      }
    });
  }

  transferOwnership(): void {
    if (!this.transferTargetId) return;
    if (!confirm('Transfer ownership? You will become an admin.')) return;
    this.communityService.transferOwnership(this.communityId, this.transferTargetId).subscribe({
      next: () => {
        this.transferTargetId = '';
        this.loadCommunity();
      },
      error: (err) => this.error = err.error?.error || 'Could not transfer ownership.'
    });
  }

  removeMember(member: CommunityMemberResponse): void {
    if (!confirm('Remove @' + member.username + ' from this community?')) return;
    this.communityService.removeMember(this.communityId, member.userId).subscribe({
      next: () => {
        this.loadMembers();
        this.loadModLog();
        this.toastService.showSuccess('Member removed.');
      },
      error: (err) => {
        this.error = err.error?.error || 'Could not remove member.';
        this.toastService.showError('Could not remove member.');
      }
    });
  }

  openBanModal(member: CommunityMemberResponse): void {
    this.banTarget = member;
    this.banReason = '';
    this.banDuration = '';
    this.showBanModal = true;
  }

  closeBanModal(): void {
    this.showBanModal = false;
    this.banTarget = null;
  }

  confirmBan(): void {
    if (!this.banTarget) return;
    this.banning = true;
    this.communityService.banMember(this.communityId, this.banTarget.userId, {
      reason: this.banReason || undefined,
      duration: this.banDuration || undefined
    }).subscribe({
      next: () => {
        this.banning = false;
        this.toastService.showSuccess('Member banned.');
        this.closeBanModal();
        this.loadMembers();
        this.loadBans();
        this.loadModLog();
      },
      error: (err) => {
        this.banning = false;
        this.error = err.error?.error || 'Could not ban user.';
        this.toastService.showError('Could not ban user.');
      }
    });
  }

  unbanMember(userId: string): void {
    if (!confirm('Unban this user?')) return;
    this.communityService.unbanMember(this.communityId, userId).subscribe({
      next: () => {
        this.loadBans();
        this.loadModLog();
      },
      error: (err) => this.error = err.error?.error || 'Could not unban user.'
    });
  }
}
