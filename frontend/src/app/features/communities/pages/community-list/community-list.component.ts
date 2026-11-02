import { Component, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { CommunityService, CommunityResponse } from '../../../../core/community.service';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';

@Component({
  selector: 'app-community-list',
  standalone: true,
  imports: [CommonModule, RouterLink, PostSkeletonComponent],
  template: `
    <div class="container">
      <div class="header">
        <h1>Communities</h1>
        <button class="btn-primary" routerLink="/communities/new">Create Community</button>
      </div>

      <app-post-skeleton *ngIf="loading" [count]="5"></app-post-skeleton>
      <div *ngIf="error" class="error-message">{{ error }}</div>

      <div *ngIf="!loading && communities.length === 0" class="empty">
        <p>No communities yet. Be the first to create one!</p>
      </div>

      <div class="community-list" *ngIf="!loading">
        <div class="community-card" *ngFor="let c of communities" (click)="viewCommunity(c.slug)">
          <div class="card-avatar-col">
            <div class="card-avatar" *ngIf="c.avatarUrl">
              <img [src]="c.avatarUrl" alt="" class="card-avatar-img">
            </div>
            <div class="card-avatar card-avatar-fallback" *ngIf="!c.avatarUrl">
              {{ c.name.charAt(0).toUpperCase() }}
            </div>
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
      </div>

      <div class="pagination" *ngIf="totalPages > 1">
        <button [disabled]="currentPage === 0" (click)="goToPage(currentPage - 1)">Previous</button>
        <span>Page {{ currentPage + 1 }} of {{ totalPages }}</span>
        <button [disabled]="currentPage >= totalPages - 1" (click)="goToPage(currentPage + 1)">Next</button>
      </div>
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
    @media (max-width: 767px) {
      .container { margin: var(--sp-md) auto; }
      .header h1 { font-size: var(--fs-xl); }
      .community-card { padding: var(--sp-md); }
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
    private router: Router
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
        this.error = 'Failed to load communities.';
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
