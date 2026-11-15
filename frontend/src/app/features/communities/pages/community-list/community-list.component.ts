import { Component, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CommunityService, CommunityResponse } from '../../../../core/community.service';
import { AuthService } from '../../../../core/auth.service';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';

@Component({
    selector: 'app-community-list',
    imports: [CommonModule, RouterLink, PostSkeletonComponent],
    template: `
    <div class="container">
      <div class="header">
        <h1>Communities</h1>
        <!-- Guests get one sign-in prompt, not a button that bounces to the login wall (R-10). -->
        @if (authService.currentUser$ | async) {
          <a class="btn-primary" routerLink="/communities/new">Create community</a>
        } @else {
          <a class="btn-secondary" routerLink="/login" [queryParams]="{ redirectUrl: '/communities/new' }">Sign in to create a community</a>
        }
      </div>

      @if (loading) {
        <app-post-skeleton [count]="5"></app-post-skeleton>
      }
      @if (error) {
        <div class="error-message">{{ error }}</div>
      }

      @if (!loading && communities.length === 0) {
        <div class="empty">
          <p>No communities yet.</p>
        </div>
      }

      @if (!loading) {
        <div class="community-list">
          @for (c of communities; track c) {
            <div class="community-card" (click)="viewCommunity(c.slug)">
              <div class="card-avatar-col">
                @if (c.avatarUrl) {
                  <div class="card-avatar">
                    <img [src]="c.avatarUrl" alt="" class="card-avatar-img">
                  </div>
                }
                @if (!c.avatarUrl) {
                  <div class="card-avatar card-avatar-fallback">
                    {{ c.name.charAt(0).toUpperCase() }}
                  </div>
                }
              </div>
              <div class="card-body">
                <div class="card-top">
                  <h3>{{ c.name }}</h3>
                  <span class="badge" [class.public]="c.visibility === 'PUBLIC'" [class.private]="c.visibility === 'PRIVATE'">
                    {{ c.visibility === 'PUBLIC' ? 'Public' : 'Private' }}
                  </span>
                </div>
                <p class="description">{{ c.description || 'No description' }}</p>
                <div class="card-meta">
                  <span>{{ c.memberCount }} {{ c.memberCount === 1 ? 'member' : 'members' }}</span>
                  <span>Created by u/{{ c.ownerUsername }}</span>
                </div>
              </div>
            </div>
          }
        </div>
      }

      @if (totalPages > 1) {
        <div class="pagination">
          <button [disabled]="currentPage === 0" (click)="goToPage(currentPage - 1)">Previous</button>
          <span>Page {{ currentPage + 1 }} of {{ totalPages }}</span>
          <button [disabled]="currentPage >= totalPages - 1" (click)="goToPage(currentPage + 1)">Next</button>
        </div>
      }
    </div>
    `,
    styles: [`
    .container { max-width: var(--container-max-width); margin: var(--sp-xl) auto; padding: 0 var(--sp-md); }
    .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--sp-lg); flex-wrap: wrap; gap: var(--sp-md); }
    .header h1 { margin: 0; font-size: var(--fs-2xl); color: var(--ink); }
    .btn-primary {
      padding: var(--sp-sm) var(--sp-lg); background: var(--signal); color: var(--on-signal); border: none;
      border-radius: var(--r-soft); font-size: var(--fs-base); font-weight: 600; cursor: pointer;
      text-decoration: none;
    }
    .btn-primary:hover { background: var(--signal-strong); }
    .btn-secondary {
      padding: var(--sp-sm) var(--sp-lg); border: 1px solid var(--rule); border-radius: var(--r-soft);
      color: var(--ink); font-size: var(--fs-sm); font-weight: 600; text-decoration: none;
    }
    .btn-secondary:hover { border-color: var(--ink); }
    .loading { text-align: center; color: var(--muted); padding: var(--sp-xl); }
    .error-message {
      background: var(--danger-surface); color: var(--danger-strong); padding: var(--sp-sm); border-radius: var(--r-soft);
      margin-bottom: var(--sp-md); font-size: var(--fs-sm);
    }
    .empty { text-align: center; color: var(--muted); padding: var(--sp-2xl); background: var(--surface); border: 1px solid var(--rule); border-radius: var(--r-soft); }
    .community-list { display: flex; flex-direction: column; gap: var(--sp-md); }
    .community-card {
      background: var(--surface); border: 1px solid var(--rule); border-radius: var(--r-soft);
      padding: var(--sp-lg); cursor: pointer; transition: background-color 0.2s;
      display: flex;
      align-items: flex-start;
      gap: var(--sp-md);
    }
    .community-card:hover { background: var(--hover); }
    .card-avatar-col { flex-shrink: 0; }
    .card-avatar { width: 48px; height: 48px; border-radius: var(--r-round); overflow: hidden; }
    .card-avatar-img { width: 100%; height: 100%; object-fit: cover; }
    .card-avatar-fallback { display: flex; align-items: center; justify-content: center; background: var(--signal); color: var(--on-signal); font-size: var(--fs-lg); font-weight: 700; }
    .card-body { flex: 1; min-width: 0; }
    .card-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--sp-sm); flex-wrap: wrap; gap: var(--sp-sm); }
    .card-top h3 { margin: 0; font-size: var(--fs-lg); color: var(--ink); }
    .badge {
      font-size: var(--fs-xs); padding: var(--sp-xs) var(--sp-sm); border-radius: var(--r-soft); font-weight: 500;
    }
    .badge.public { background: var(--hover); color: var(--muted); }
    .badge.private { background: var(--hover); color: var(--ink); border: 1px solid var(--rule); }
    .description { color: var(--muted); margin: var(--sp-xs) 0 var(--sp-sm); font-size: var(--fs-sm); }
    .card-meta { display: flex; gap: var(--sp-md); font-size: var(--fs-sm); color: var(--muted); flex-wrap: wrap; }
    .pagination {
      display: flex; justify-content: center; align-items: center; gap: var(--sp-md);
      margin-top: var(--sp-lg);
    }
    .pagination button {
      padding: var(--sp-sm) var(--sp-md); border: 1px solid var(--rule); background: var(--paper); border-radius: var(--r-soft);
      cursor: pointer;
    }
    .pagination button:disabled { opacity: 0.4; cursor: not-allowed; }
    .pagination span { font-size: var(--fs-sm); color: var(--muted); }
    /* Phones: one 16px gutter (main's), and the list runs edge to edge with hairlines (R-09). */
    @media (max-width: 767px) {
      .container { margin: 0 auto; padding: 0; }
      .header h1 { font-size: var(--fs-xl); }
      .community-list { gap: 0; margin: 0 calc(-1 * var(--sp-md)); border-top: 1px solid var(--rule); }
      .community-card { padding: var(--sp-md); border: none; border-bottom: 1px solid var(--rule); border-radius: 0; background: none; }
    }
  `]
})
export class CommunityListComponent implements OnInit {
  communities: CommunityResponse[] = [];
  loading = false;
  error = '';
  currentPage = 0;
  totalPages = 0;

  constructor(
    private communityService: CommunityService,
    private router: Router,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadCommunities();
  }

  loadCommunities(): void {
    this.loading = true;
    this.error = '';
    this.communityService.listPublic(this.currentPage).subscribe({
      next: (page) => {
        this.communities = page.content;
        this.totalPages = page.totalPages;
        this.loading = false;
      },
      error: () => {
        this.error = 'Could not load communities.';
        this.loading = false;
      }
    });
  }

  goToPage(page: number): void {
    this.currentPage = page;
    this.loadCommunities();
  }

  viewCommunity(slug: string): void {
    this.router.navigate(['/c', slug]);
  }
}
