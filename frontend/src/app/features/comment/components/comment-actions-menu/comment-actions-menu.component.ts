import { Component, Input, Output, EventEmitter, HostListener, ElementRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth.service';
import { CommentService } from '../../../../core/comment.service';
import { ToastService } from '../../../../core/toast.service';
import { AnonymousBrowsingService } from '../../../../core/anonymous-browsing.service';
import { ActionSheetComponent } from '../../../../shared/components/action-sheet/action-sheet.component';

@Component({
  selector: 'app-comment-actions-menu',
  standalone: true,
  imports: [CommonModule, RouterLink, ActionSheetComponent],
  template: `
    <div class="menu-container">
      <button type="button" class="trigger-btn" (click)="toggleMenu($event)" aria-label="More options" aria-haspopup="menu" [attr.aria-expanded]="isOpen">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="5" r="1.5"></circle>
          <circle cx="12" cy="12" r="1.5"></circle>
          <circle cx="12" cy="19" r="1.5"></circle>
        </svg>
      </button>

      <app-action-sheet [open]="isOpen" label="Comment actions" (dismissed)="isOpen = false">
        
        <!-- OWNER MENU -->
        <ng-container *ngIf="isOwner">
          <button class="menu-item" (click)="editComment()">
            Edit comment
          </button>
          <button class="menu-item text-danger" (click)="deleteComment()">
            Delete comment
          </button>
          <button class="menu-item" (click)="copyLink()">
            Copy link
          </button>
        </ng-container>

        <!-- VIEWER MENU -->
        <ng-container *ngIf="!isOwner">
          <button class="menu-item" (click)="copyLink()">
            Copy link
          </button>
          <a *ngIf="authorUsername" [routerLink]="['/u', authorUsername]" class="menu-item" (click)="closeMenu()">
            View profile
          </a>
        </ng-container>

      </app-action-sheet>
    </div>
  `,
  styles: [`
    .menu-container { position: relative; display: inline-block; }
    
    .trigger-btn { background: transparent; border: none; color: var(--muted); cursor: pointer; padding: var(--sp-xs); border-radius: var(--r-round); display: flex; align-items: center; justify-content: center; transition: background-color 0.15s, color 0.15s; width: 32px; height: 32px; margin-top: -6px; margin-right: calc(var(--sp-sm) * -1); }
    .trigger-btn:hover { background-color: var(--hover); color: var(--ink); }
    
    
    .menu-item { display: flex; align-items: center; gap: var(--sp-md); width: 100%; padding: var(--sp-md) var(--sp-lg); background: transparent; border: none; color: var(--ink); font-size: var(--fs-base); font-weight: 500; text-align: left; cursor: pointer; text-decoration: none; transition: background-color 0.1s; }
    .menu-item:hover:not(.disabled) { background-color: var(--hover); }
    .menu-item.disabled { opacity: 0.5; cursor: not-allowed; }
    
    .text-danger { color: var(--danger); }
    .text-danger:hover { background-color: var(--danger-surface); }
    
    @media (max-width: 767px) {
      .menu-item { padding: var(--sp-md) var(--sp-lg); font-size: var(--fs-lg); }
    }
  `]
})
export class CommentActionsMenuComponent implements OnInit {
  @Input() postId!: string;
  @Input() commentId!: string;
  @Input() authorId?: string | null;
  @Input() authorUsername?: string | null;
  
  @Output() deleteRequested = new EventEmitter<void>();
  @Output() editRequested = new EventEmitter<void>();

  isOpen = false;
  isOwner = false;

  constructor(
    private authService: AuthService,
    private anonymousBrowsingService: AnonymousBrowsingService,
    private toastService: ToastService,
    private eRef: ElementRef
  ) {}

  ngOnInit(): void {
    this.authService.checkAuth().subscribe(u => {
      if (!u) {
        this.isOwner = false;
      } else if (this.authorId && u.id === this.authorId) {
        this.isOwner = true;
      } else if (this.authorUsername && u.username === this.authorUsername) {
        this.isOwner = true;
      } else {
        this.isOwner = false;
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


  // --- Owner Actions ---

  editComment(): void {
    this.closeMenu();
    this.editRequested.emit();
  }

  deleteComment(): void {
    this.closeMenu();
    this.deleteRequested.emit();
  }

  // --- Shared Actions ---

  copyLink(): void {
    this.closeMenu();
    const url = `${window.location.origin}/posts/${this.postId}#comment-${this.commentId}`;
    navigator.clipboard.writeText(url).then(
      () => this.toastService.showSuccess('Link copied.'),
      () => this.toastService.showError('Could not copy link.')
    );
  }
}
