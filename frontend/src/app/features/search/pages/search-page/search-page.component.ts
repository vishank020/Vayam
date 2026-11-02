import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { SearchService, SearchResult } from '../../../../core/search.service';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';
import { FollowService } from '../../../../core/follow.service';
import { AuthService } from '../../../../core/auth.service';

@Component({
  selector: 'app-search-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PostSkeletonComponent],
  template: `
    <div class="search-page">
      <app-post-skeleton *ngIf="loading" [count]="5"></app-post-skeleton>

      <div class="no-results" *ngIf="!loading && searched && results.length === 0">
        No results found for "{{ initialQuery }}"
      </div>

      <div class="results" *ngIf="results.length > 0">
        <div class="result-card" *ngFor="let result of results">
          <div class="result-card-header">
            <span class="result-type" [ngClass]="'type--' + result.type.toLowerCase()">
              {{ result.type }}
            </span>
          </div>
          <div class="result-content-row">
            <div *ngIf="result.type === 'USER'" class="result-avatar">
              <div *ngIf="result.avatarUrl" class="img-wrapper search-avatar-wrapper">
                <div class="skeleton skeleton-overlay" *ngIf="!isImageLoaded(result.avatarUrl)"></div>
                <img [src]="result.avatarUrl" (load)="onImageLoaded(result.avatarUrl)" class="search-avatar-img" alt="avatar" />
              </div>
              <div *ngIf="!result.avatarUrl" class="search-avatar-initials">
                {{ (result.title || '?')[0] | uppercase }}
              </div>
            </div>
            <div class="result-text">
              <a [routerLink]="result.url" class="result-title">{{ result.title }}</a>
              <p class="result-desc">{{ result.description }}</p>
            </div>
            <div *ngIf="result.type === 'USER' && result.id !== currentUserId" class="result-actions">
              <button class="follow-btn" (click)="toggleFollow($event, result)" [class.following]="followedUsers[result.id]">
                {{ followedUsers[result.id] ? 'Following' : 'Follow' }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="pagination" *ngIf="totalPages > 1">
        <button [disabled]="page === 0" (click)="goToPage(page - 1)">Previous</button>
        <span>Page {{ page + 1 }} of {{ totalPages }}</span>
        <button [disabled]="page >= totalPages - 1" (click)="goToPage(page + 1)">Next</button>
      </div>
    </div>
  `,
  styles: [`
    .search-page {
      max-width: var(--container-feed);
      margin: var(--sp-xl) auto;
      padding: 0 var(--sp-md);
    }

    .loading, .no-results {
      text-align: center;
      color: var(--text-muted);
      padding: var(--sp-2xl) 0;
    }
    .results { display: flex; flex-direction: column; gap: var(--sp-md); }
    .result-card {
      background: var(--bg-main);
      border: 1px solid var(--border-color);
      border-radius: var(--r-soft);
      padding: var(--sp-md) var(--sp-lg);
    }
    .result-card-header {
      margin-bottom: var(--sp-sm);
    }
    .result-content-row {
      display: flex;
      align-items: center;
      gap: var(--sp-md);
    }
    .result-text {
      flex: 1;
    }
    .result-avatar {
      flex-shrink: 0;
    }
    .search-avatar-wrapper {
      width: 36px;
      height: 36px;
      border-radius: var(--r-round);
    }
    .search-avatar-img, .search-avatar-initials {
      width: 48px;
      height: 48px;
      border-radius: var(--r-round);
      object-fit: cover;
    }
    .search-avatar-initials {
      background: var(--text-main);
      color: var(--bg-main);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: var(--fs-lg);
      font-weight: 700;
    }
    .result-type {
      display: inline-block;
      font-size: var(--fs-xs);
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: var(--sp-xs) var(--sp-sm);
      border-radius: var(--r-soft);
      border: 1px solid var(--border-color);
    }
    .type--post { background: var(--bg-hover); color: var(--text-main); }
    .type--community { background: var(--bg-hover); color: var(--text-main); }
    .type--user { background: var(--bg-hover); color: var(--text-main); }
    .result-title {
      display: block;
      font-size: var(--fs-lg);
      font-weight: 700;
      color: var(--text-main);
      text-decoration: none;
      margin-bottom: var(--sp-xs);
    }
    .result-title:hover { text-decoration: underline; }
    .result-desc {
      color: var(--text-muted);
      font-size: var(--fs-sm);
      margin: 0;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--sp-md);
      margin-top: var(--sp-xl);
    }
    .pagination button {
      background: transparent;
      border: 1px solid var(--border-color);
      color: var(--text-main);
      border-radius: var(--r-soft);
      padding: var(--sp-sm) var(--sp-md);
      cursor: pointer;
      font-size: var(--fs-sm);
      font-weight: 600;
      text-transform: uppercase;
    }
    .pagination button:disabled { opacity: 0.5; cursor: not-allowed; }
    .pagination button:hover:not(:disabled) { background: var(--bg-hover); border-color: var(--text-main); }
    .pagination span { font-size: var(--fs-sm); color: var(--text-muted); font-weight: 600; }
    
    .result-actions {
      flex-shrink: 0;
    }
    .follow-btn {
      padding: var(--sp-sm) var(--sp-md);
      border-radius: var(--r-round);
      font-size: var(--fs-sm);
      font-weight: 700;
      border: 1px solid var(--text-main);
      background: var(--text-main);
      color: var(--bg-main);
      cursor: pointer;
      transition: all 0.15s;
    }
    .follow-btn:hover {
      opacity: 0.9;
    }
    .follow-btn.following {
      background: transparent;
      color: var(--text-main);
      border-color: var(--border-color);
    }
    .follow-btn.following:hover {
      background: rgba(239, 68, 68, 0.1);
      color: var(--danger);
      border-color: var(--danger);
    }

    @media (max-width: 767px) {
      .search-page { margin: var(--sp-md) auto; }
      .search-bar { flex-wrap: wrap; }
      .search-input { min-width: 100%; }
      .search-type { flex: 1; }
      .search-btn { flex: 1; }
      .result-card { padding: var(--sp-md); }
      .result-title { font-size: var(--fs-base); }
      .search-avatar-img, .search-avatar-initials { width: 36px; height: 36px; font-size: var(--fs-base); }
    }
  `]
})
export class SearchPageComponent implements OnInit {
  query = '';
  initialQuery = '';
  type = 'all';
  results: SearchResult[] = [];
  loading = false;
  searched = false;
  page = 0;
  totalPages = 0;
  loadedImages = new Set<string>();
  currentUserId: string | null = null;
  followedUsers: { [userId: string]: boolean } = {};

  onImageLoaded(url: string): void {
    this.loadedImages.add(url);
  }

  isImageLoaded(url: string): boolean {
    return this.loadedImages.has(url);
  }

  constructor(
    private searchService: SearchService,
    private followService: FollowService,
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.authService.checkAuth().subscribe(u => {
      this.currentUserId = u ? u.id : null;
    });
    this.route.queryParams.subscribe(params => {
      if (params['q']) {
        this.query = params['q'];
        this.initialQuery = params['q'];
        this.type = params['type'] || 'all';
        this.doSearch();
      }
    });
  }



  doSearch(): void {
    this.loading = true;
    this.searched = true;
    this.searchService.search(this.query, this.type, this.page).subscribe({
      next: (res) => {
        this.results = res.results;
        this.totalPages = Math.ceil(res.total / res.size) || 1;
        this.loading = false;

        // Fetch follow status for USER results
        if (this.currentUserId) {
          this.results.forEach(r => {
            if (r.type === 'USER' && r.id !== this.currentUserId) {
              this.followService.isFollowing(r.id).subscribe({
                next: (status) => {
                  this.followedUsers[r.id] = status.isFollowing;
                }
              });
            }
          });
        }
      },
      error: () => this.loading = false
    });
  }

  toggleFollow(event: Event, result: SearchResult): void {
    event.stopPropagation();
    event.preventDefault();
    if (!this.currentUserId) {
      this.router.navigate(['/login']);
      return;
    }
    const isFollowing = this.followedUsers[result.id] || false;
    const request = isFollowing
      ? this.followService.unfollow(result.id)
      : this.followService.follow(result.id);

    request.subscribe({
      next: () => {
        this.followedUsers[result.id] = !isFollowing;
      }
    });
  }

  goToPage(p: number): void {
    this.page = p;
    this.doSearch();
  }
}
