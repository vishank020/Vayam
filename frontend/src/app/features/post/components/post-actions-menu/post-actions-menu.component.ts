import { Component, Input, Output, EventEmitter, HostListener, ElementRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth.service';
import { PostService } from '../../../../core/post.service';
import { CommunityService, CommunityMemberResponse } from '../../../../core/community.service';
import { AnonymousBrowsingService } from '../../../../core/anonymous-browsing.service';
import { ToastService } from '../../../../core/toast.service';
import { FollowService } from '../../../../core/follow.service';
import { ActionSheetComponent } from '../../../../shared/components/action-sheet/action-sheet.component';

@Component({
  selector: 'app-post-actions-menu',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ActionSheetComponent],
  template: `
    <div class="menu-container">
      <button type="button" class="trigger-btn" (click)="toggleMenu($event)" aria-label="More options" aria-haspopup="menu" [attr.aria-expanded]="isOpen">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="5" r="1.5"></circle>
          <circle cx="12" cy="12" r="1.5"></circle>
          <circle cx="12" cy="19" r="1.5"></circle>
        </svg>
      </button>

      <app-action-sheet [open]="isOpen" label="Post actions" (dismissed)="isOpen = false">
        
        <!-- OWNER MENU -->
        <ng-container *ngIf="isOwner">
          <a [routerLink]="['/posts', postId, 'edit']" class="menu-item" (click)="closeMenu()">
            Edit post
          </a>
          <button class="menu-item text-danger" (click)="deletePost()">
            Delete post
          </button>
          <button class="menu-item" (click)="copyLink()">
            Copy link
          </button>
          <button class="menu-item disabled" disabled>
            Pin post <span class="badge">Soon</span>
          </button>
          <button class="menu-item disabled" disabled>
            View insights <span class="badge">Soon</span>
          </button>
        </ng-container>

        <!-- GUEST MENU -->
        <ng-container *ngIf="!isLoggedIn">
          <button class="menu-item" (click)="copyLink()">
            Copy link
          </button>
          <a class="menu-item" routerLink="/login" [queryParams]="{ redirectUrl: currentUrl }" (click)="closeMenu()">
            Sign in to save, follow or report
          </a>
        </ng-container>

        <!-- VIEWER MENU -->
        <ng-container *ngIf="isLoggedIn && !isOwner">
          <button class="menu-item" (click)="followPost()">
            Follow post
          </button>
          <button class="menu-item" *ngIf="authorId" (click)="toggleFollowAuthor()">
            {{ isFollowingAuthor ? 'Unfollow author' : 'Follow author' }}
          </button>
          <button class="menu-item" (click)="notInterested()">
            Not interested
          </button>
          <button class="menu-item" (click)="savePost()">
            {{ isSaved ? 'Unsave post' : 'Save post' }}
          </button>
          <button class="menu-item" (click)="openReportModal()">
            Report post
          </button>
          
          <div class="menu-divider"></div>

          <button class="menu-item disabled" disabled>
            Add to collection <span class="badge">Soon</span>
          </button>
        </ng-container>

      </app-action-sheet>
    </div>

    <!-- Report Modal -->
    <div class="modal-overlay" *ngIf="showReportModal" (click)="closeReportModal()">
      <div class="modal-content" (click)="$event.stopPropagation()">
        <h3>Report post</h3>
        <p class="modal-subtitle">Help us understand what's happening.</p>
        
        <div class="report-options">
          <label class="radio-label" *ngFor="let reason of reportReasons">
            <input type="radio" name="reportReason" [value]="reason" [(ngModel)]="selectedReason">
            <span>{{ reason }}</span>
          </label>
        </div>

        <div class="custom-reason" *ngIf="selectedReason === 'Other'">
          <textarea [(ngModel)]="customReason" placeholder="Please provide more details..." rows="3"></textarea>
        </div>

        <div class="modal-actions">
          <button class="btn-cancel" (click)="closeReportModal()">Cancel</button>
          <button class="btn-submit" (click)="submitReport()" [disabled]="!canSubmitReport()">Submit</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .menu-container { position: relative; display: inline-block; }
    
    .trigger-btn { background: transparent; border: none; color: var(--muted); cursor: pointer; padding: var(--sp-sm); border-radius: var(--r-round); display: flex; align-items: center; justify-content: center; transition: background-color 0.15s, color 0.15s; width: 36px; height: 36px; }
    .trigger-btn:hover { background-color: var(--hover); color: var(--ink); }
    
    
    .menu-item { display: flex; align-items: center; gap: var(--sp-md); width: 100%; padding: var(--sp-md) var(--sp-lg); background: transparent; border: none; color: var(--ink); font-size: var(--fs-base); font-weight: 500; text-align: left; cursor: pointer; text-decoration: none; transition: background-color 0.1s; }
    .menu-item:hover:not(.disabled) { background-color: var(--hover); }
    .menu-item.disabled { opacity: 0.5; cursor: not-allowed; }
    
    .text-danger { color: var(--danger); }
    .text-danger:hover { background-color: var(--danger-surface); }
    
    .icon { font-size: var(--fs-lg); width: 20px; text-align: center; }
    .badge { margin-left: auto; font-size: var(--fs-label); background: var(--rule); color: var(--muted); padding: var(--sp-xs) var(--sp-sm); border-radius: var(--r-round); font-weight: 600; }
    
    .menu-divider { height: 1px; background-color: var(--rule); margin: var(--sp-sm) 0; }

    /* Modal Styles */
    .modal-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: var(--scrim); display: flex; align-items: center; justify-content: center; z-index: 2000; padding: var(--sp-md); }
    .modal-content { background: var(--surface); border-radius: var(--r-soft); padding: var(--sp-xl); width: 100%; max-width: 400px; border: 1px solid var(--rule); }
    .modal-content h3 { margin: 0 0 var(--sp-xs); font-size: var(--fs-lg); font-weight: 800; color: var(--ink); }
    .modal-subtitle { margin: 0 0 var(--sp-lg); color: var(--muted); font-size: var(--fs-sm); }
    
    .report-options { display: flex; flex-direction: column; gap: var(--sp-md); margin-bottom: var(--sp-lg); }
    .radio-label { display: flex; align-items: center; gap: var(--sp-md); cursor: pointer; font-size: var(--fs-base); color: var(--ink); font-weight: 500; }
    .radio-label input[type="radio"] { accent-color: var(--ink); width: 1.1rem; height: 1.1rem; }
    
    .custom-reason textarea { width: 100%; padding: var(--sp-md); border-radius: var(--r-soft); border: 1px solid var(--rule); background: var(--paper); color: var(--ink); font-family: inherit; font-size: var(--fs-sm); resize: vertical; margin-bottom: var(--sp-lg); box-sizing: border-box; }
    .custom-reason textarea:focus { border-color: var(--ink); }
    
    .modal-actions { display: flex; justify-content: flex-end; gap: var(--sp-md); }
    .btn-cancel, .btn-submit { padding: var(--sp-sm) var(--sp-lg); border-radius: var(--r-soft); font-weight: 700; font-size: var(--fs-sm); cursor: pointer; transition: opacity 0.15s; }
    .btn-cancel { background: transparent; border: 1px solid var(--rule); color: var(--ink); }
    .btn-cancel:hover { background: var(--hover); }
    .btn-submit { background: var(--danger); border: 1px solid var(--danger); color: var(--on-danger); }
    .btn-submit:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-submit:hover:not(:disabled) { opacity: 0.9; }
    
    @media (max-width: 767px) {
      .menu-item { padding: var(--sp-md) var(--sp-lg); font-size: var(--fs-lg); }
    }
  `]
})
export class PostActionsMenuComponent implements OnInit {
  @Input() postId!: string;
  @Input() authorId?: string | null;
  @Input() authorUsername?: string | null;
  @Input() isSaved = false;
  @Output() deleteRequested = new EventEmitter<void>();
  @Output() hidden = new EventEmitter<void>();
  @Input() targetMember?: CommunityMemberResponse | null;
  @Input() currentUserId?: string | null;
  @Input() communityRole?: string | null;
  @Output() promoteRequested = new EventEmitter<{ targetMember: CommunityMemberResponse; newRole: 'ADMIN' | 'MOD' | 'MEMBER' }>();
  @Output() removeRequested = new EventEmitter<CommunityMemberResponse>();
  @Output() banRequested = new EventEmitter<CommunityMemberResponse>();

  isOpen = false;
  isOwner = false;
  isFollowingAuthor = false;
  isLoggedIn = false;
  
  // Report modal state
  showReportModal = false;
  reportReasons = ['Spam', 'Harassment', 'Hate Speech', 'Misinformation', 'NSFW', 'Other'];
  selectedReason = '';
  customReason = '';

  constructor(
    private router: Router,
    private authService: AuthService,
    private postService: PostService,
    private communityService: CommunityService,
    private toastService: ToastService,
    private anonymousBrowsingService: AnonymousBrowsingService,
    private followService: FollowService,
    private eRef: ElementRef
  ) {}

  ngOnInit(): void {
    this.authService.checkAuth().subscribe(u => {
      this.isLoggedIn = u !== null;
      if (!u) {
        this.isOwner = false;
      } else if (this.authorId && u.id === this.authorId) {
        this.isOwner = true;
      } else if (this.authorUsername && u.username === this.authorUsername) {
        this.isOwner = true;
      } else {
        this.isOwner = false;
      }

      if (this.isLoggedIn && !this.isOwner && this.authorId) {
        this.followService.isFollowing(this.authorId).subscribe({
          next: (res) => {
            this.isFollowingAuthor = res.isFollowing;
          },
          error: () => {}
        });
      }
    });
  }



  toggleMenu(event: Event): void {
    event.stopPropagation();
    this.isOpen = !this.isOpen;
  }

  closeMenu(): void {
    this.isOpen = false;
  }

  @HostListener('document:click', ['$event'])
  clickout(event: Event) {
    if (!this.eRef.nativeElement.contains(event.target)) {
      this.closeMenu();
    }
  }

  @HostListener('document:keydown.escape')
  onKeydownHandler(): void {
    // The sheet handles its own Escape; this closes the report dialog.
    this.closeReportModal();
  }

  get currentUrl(): string {
    return this.router.url;
  }

  // --- Owner Actions ---

  deletePost(): void {
    this.closeMenu();
    this.deleteRequested.emit();
  }

  // --- Shared Actions ---

  copyLink(): void {
    this.closeMenu();
    const url = `${window.location.origin}/posts/${this.postId}`;
      navigator.clipboard.writeText(url).then(() => {
      this.toastService.showSuccess('Link copied.');
    });
  }

  // --- Viewer Actions ---

  savePost(): void {
    if (!this.isLoggedIn) {
      this.closeMenu();
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    this.closeMenu();
    if (!this.anonymousBrowsingService.interceptAction()) return;
    const currentlySaved = this.isSaved;
    const request = currentlySaved
      ? this.postService.unsavePost(this.postId)
      : this.postService.savePost(this.postId);
    request.subscribe({
      next: () => {
        this.isSaved = !currentlySaved;
        this.toastService.showSuccess(currentlySaved ? 'Post unsaved' : 'Post saved');
      },
      error: () => {
        this.toastService.showError('Could not save post.');
      }
    });
  }

  followPost(): void {
    if (!this.isLoggedIn) {
      this.closeMenu();
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    this.closeMenu();
    if (!this.anonymousBrowsingService.interceptAction()) return;
    // TODO: simulated — backend endpoint not yet implemented
    this.toastService.show('Following posts is not available yet.');
  }

  toggleFollowAuthor(): void {
    if (!this.isLoggedIn) {
      this.closeMenu();
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    this.closeMenu();
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.authorId) return;

    const request = this.isFollowingAuthor
      ? this.followService.unfollow(this.authorId)
      : this.followService.follow(this.authorId);

    request.subscribe({
      next: () => {
        this.isFollowingAuthor = !this.isFollowingAuthor;
        this.toastService.showSuccess(this.isFollowingAuthor ? 'Followed user' : 'Unfollowed user');
      },
      error: () => {
        this.toastService.showError('Could not update follow status.');
      }
    });
  }

  notInterested(): void {
    if (!this.isLoggedIn) {
      this.closeMenu();
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    this.closeMenu();
    if (!this.anonymousBrowsingService.interceptAction()) return;
    this.hidden.emit();
  }

  // --- Report Actions ---

  openReportModal(): void {
    if (!this.isLoggedIn) {
      this.closeMenu();
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    this.closeMenu();
    if (!this.anonymousBrowsingService.interceptAction()) return;
    this.showReportModal = true;
    this.selectedReason = '';
    this.customReason = '';
  }

  closeReportModal(): void {
    this.showReportModal = false;
  }

  canSubmitReport(): boolean {
    if (!this.selectedReason) return false;
    if (this.selectedReason === 'Other' && !this.customReason.trim()) return false;
    return true;
  }

  submitReport(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.isLoggedIn) {
      this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    const reason = this.selectedReason === 'Other' ? this.customReason.trim() : this.selectedReason;
    this.postService.reportPost(this.postId, reason).subscribe({
      next: () => {
        this.closeReportModal();
        this.toastService.showSuccess('Post reported.');
      },
      error: () => {
        this.toastService.showError('Could not report post.');
      }
    });
  }
}
