import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { SearchService, SearchResult } from '../../../../core/search.service';
import { SentenceCasePipe } from '../../../../core/sentence-case.pipe';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';
import { FollowService } from '../../../../core/follow.service';
import { AuthService } from '../../../../core/auth.service';
import { SignInService } from '../../../../core/sign-in.service';

@Component({
    selector: 'app-search-page',
    imports: [CommonModule, FormsModule, RouterLink, PostSkeletonComponent, SentenceCasePipe],
    template: `
    <div class="search-page">
      @if (loading) {
        <app-post-skeleton [count]="5"></app-post-skeleton>
      }

      @if (!loading && searched && results.length === 0) {
        <div class="no-results">
          No results found for "{{ initialQuery }}"
        </div>
      }

      @if (results.length > 0) {
        <div class="results">
          @for (result of results; track result) {
            <div class="result-card">
              <div class="result-card-header">
                <span class="result-type" [ngClass]="'type--' + result.type.toLowerCase()">
                  {{ result.type | sentenceCase }}
                </span>
              </div>
              <div class="result-content-row">
                @if (result.type === 'USER') {
                  <div class="result-avatar">
                    @if (result.avatarUrl) {
                      <div class="img-wrapper search-avatar-wrapper">
                        @if (!isImageLoaded(result.avatarUrl)) {
                          <div class="skeleton skeleton-overlay"></div>
                        }
                        <img [src]="result.avatarUrl" (load)="onImageLoaded(result.avatarUrl)" class="search-avatar-img" alt="avatar" />
                      </div>
                    }
                    @if (!result.avatarUrl) {
                      <div class="search-avatar-initials">
                        {{ (result.title || '?')[0] | uppercase }}
                      </div>
                    }
                  </div>
                }
                <div class="result-text">
                  <a [routerLink]="result.url" class="result-title">{{ result.title }}</a>
                  <p class="result-desc">{{ result.description }}</p>
                </div>
                @if (result.type === 'USER' && result.id !== currentUserId) {
                  <div class="result-actions">
                    <button class="follow-btn" (click)="toggleFollow($event, result)" [class.following]="followedUsers[result.id]">
                      {{ followedUsers[result.id] ? 'Following' : 'Follow' }}
                    </button>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      }

      @if (totalPages > 1) {
        <div class="pagination">
          <button [disabled]="page === 0" (click)="goToPage(page - 1)">Previous</button>
          <span>Page {{ page + 1 }} of {{ totalPages }}</span>
          <button [disabled]="page >= totalPages - 1" (click)="goToPage(page + 1)">Next</button>
        </div>
      }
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
      color: var(--muted);
      padding: var(--sp-2xl) 0;
    }
    .results { display: flex; flex-direction: column; gap: var(--sp-md); }
    .result-card {
      background: var(--paper);
      border: 1px solid var(--rule);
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
      background: var(--ink);
      color: var(--paper);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: var(--fs-lg);
      font-weight: 700;
    }
    .result-type {
      display: inline-block;
      font-size: var(--fs-label);
      font-weight: 600;
      padding: var(--sp-xs) var(--sp-sm);
      border-radius: var(--r-soft);
      border: 1px solid var(--rule);
    }
    .type--post { background: var(--hover); color: var(--ink); }
    .type--community { background: var(--hover); color: var(--ink); }
    .type--user { background: var(--hover); color: var(--ink); }
    .result-title {
      display: block;
      font-size: var(--fs-lg);
      font-weight: 700;
      color: var(--ink);
      text-decoration: none;
      margin-bottom: var(--sp-xs);
    }
    .result-title:hover { text-decoration: underline; }
    .result-desc {
      color: var(--muted);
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
      border: 1px solid var(--rule);
      color: var(--ink);
      border-radius: var(--r-soft);
      padding: var(--sp-sm) var(--sp-md);
      cursor: pointer;
      font-size: var(--fs-label);
      font-weight: 600;
    }
    .pagination button:disabled { opacity: 0.5; cursor: not-allowed; }
    .pagination button:hover:not(:disabled) { background: var(--hover); border-color: var(--ink); }
    .pagination span { font-size: var(--fs-sm); color: var(--muted); font-weight: 600; }

    .result-actions {
      flex-shrink: 0;
    }
    .follow-btn {
      padding: var(--sp-sm) var(--sp-md);
      border-radius: var(--r-round);
      font-size: var(--fs-sm);
      font-weight: 700;
      border: 1px solid var(--ink);
      background: var(--ink);
      color: var(--paper);
      cursor: pointer;
      transition: background-color 0.15s, color 0.15s, border-color 0.15s, opacity 0.15s;
    }
    .follow-btn:hover {
      opacity: 0.9;
    }
    .follow-btn.following {
      background: transparent;
      color: var(--ink);
      border-color: var(--rule);
    }
    .follow-btn.following:hover {
      background: var(--danger-surface);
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
    private router: Router,
    private signIn: SignInService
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
      this.signIn.require('follow people');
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
