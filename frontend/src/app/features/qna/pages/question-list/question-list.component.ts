import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { QnaService, QuestionResponse } from '../../../../core/qna.service';
import { AnonymousBrowsingService } from '../../../../core/anonymous-browsing.service';
import { AuthService } from '../../../../core/auth.service';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';
import { timeAgo } from '../../../../core/time-ago';

@Component({
    selector: 'app-question-list',
    imports: [CommonModule, FormsModule, RouterLink, PostSkeletonComponent],
    template: `
    <div class="container">
      <div class="header">
        <h1>Questions</h1>
        <!-- Guests get one sign-in prompt, not a button that bounces to the login wall (R-10). -->
        @if (authService.currentUser$ | async) {
          <button class="btn-primary" (click)="askQuestion()">Ask question</button>
        } @else {
          <a class="btn-secondary" routerLink="/login" [queryParams]="{ redirectUrl: '/questions/new' }">Sign in to ask</a>
        }
      </div>

      <div class="search-bar">
        <input
          [(ngModel)]="searchQuery"
          (ngModelChange)="onSearchChange()"
          placeholder="Search questions..."
          class="search-input"
          />
      </div>

      <div class="filter-tabs" [class.filter-disabled]="searchQuery.trim().length > 0">
        <button
          class="filter-tab"
          [class.active]="activeFilter === 'newest'"
          [disabled]="searchQuery.trim().length > 0"
          (click)="setFilter('newest')"
        >Newest</button>
        <button
          class="filter-tab"
          [class.active]="activeFilter === 'unanswered'"
          [disabled]="searchQuery.trim().length > 0"
          (click)="setFilter('unanswered')"
        >Unanswered</button>
      </div>

      @if (loading) {
        <app-post-skeleton [count]="5"></app-post-skeleton>
      }
      @if (error) {
        <div class="error-message">{{ error }}</div>
      }

      @if (!loading && questions.length === 0) {
        <div class="empty">
          <p>{{ searchQuery.trim() ? 'No questions match your search.' : (activeFilter === 'unanswered' ? 'No unanswered questions.' : 'No questions yet.') }}</p>
        </div>
      }

      @if (!loading) {
        <div class="question-list">
          @for (q of questions; track q) {
            <div class="question-card" (click)="viewQuestion(q.id)">
              <div class="stats">
                <div class="stat">
                  <span class="stat-num">{{ q.voteCount }}</span>
                  <span class="stat-label">votes</span>
                </div>
                <div class="stat">
                  <span class="stat-num">{{ q.answerCount }}</span>
                  <span class="stat-label">{{ q.answerCount === 1 ? 'answer' : 'answers' }}</span>
                </div>
              </div>
              <div class="card-body">
                <h3>{{ q.title }}</h3>
                <p class="body-preview">{{ q.body | slice:0:150 }}{{ q.body.length > 150 ? '...' : '' }}</p>
                <div class="card-meta">
                  <span>Asked by &#64;{{ q.authorUsername }}</span>
                  <span>{{ timeAgo(q.createdAt) }}</span>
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
    .btn-primary { padding: var(--sp-sm) var(--sp-lg); background: var(--signal); color: var(--on-signal); border: none; border-radius: var(--r-soft); font-size: var(--fs-base); font-weight: 600; cursor: pointer; text-decoration: none; }
    .btn-primary:hover { background: var(--signal-strong); }
    .loading { text-align: center; color: var(--muted); padding: var(--sp-xl); }
    .error-message { background: var(--danger-surface); color: var(--danger-strong); padding: var(--sp-sm); border-radius: var(--r-soft); margin-bottom: var(--sp-md); font-size: var(--fs-sm); }
    .empty { text-align: center; color: var(--muted); padding: var(--sp-2xl); background: var(--surface); border: 1px solid var(--rule); border-radius: var(--r-soft); }
    .search-bar { margin-bottom: var(--sp-md); }
    .search-input { width: 100%; padding: var(--sp-sm) var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-soft); font-size: var(--fs-base); box-sizing: border-box; background: var(--paper); color: var(--ink); font-family: inherit; }
    .search-input:focus { border-color: var(--signal); }
    .filter-tabs { display: flex; gap: var(--sp-sm); margin-bottom: var(--sp-md); }
    .filter-tab { padding: var(--sp-sm) var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-round); background: transparent; color: var(--muted); font-size: var(--fs-sm); cursor: pointer; font-family: inherit; }
    .filter-tab.active { background: var(--signal); color: var(--on-signal); border-color: var(--signal); }
    .filter-tab:disabled { opacity: 0.4; cursor: not-allowed; }
    .filter-disabled { opacity: 0.6; }
    .question-list { display: flex; flex-direction: column; gap: var(--sp-sm); }
    .btn-secondary {
      padding: var(--sp-sm) var(--sp-lg); border: 1px solid var(--rule); border-radius: var(--r-soft);
      color: var(--ink); font-size: var(--fs-sm); font-weight: 600; text-decoration: none;
    }
    .btn-secondary:hover { border-color: var(--ink); }
    .question-card { display: flex; background: var(--surface); border: 1px solid var(--rule); border-radius: var(--r-soft); padding: var(--sp-md); cursor: pointer; transition: background-color 0.2s; gap: var(--sp-md); }
    .question-card:hover { background: var(--hover); }
    .stats { min-width: 60px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--sp-sm); }
    .stat { text-align: center; }
    .stat-num { font-size: var(--fs-lg); font-weight: 700; color: var(--ink); display: block; }
    .stat-label { font-size: var(--fs-xs); color: var(--muted); }
    .card-body { flex: 1; min-width: 0; }
    .card-body h3 { margin: 0 0 var(--sp-xs); font-size: var(--fs-lg); color: var(--signal); }
    .body-preview { color: var(--muted); margin: var(--sp-xs) 0 var(--sp-sm); font-size: var(--fs-sm); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
    .card-meta { display: flex; gap: var(--sp-md); font-size: var(--fs-sm); color: var(--muted); flex-wrap: wrap; }
    .pagination { display: flex; justify-content: center; align-items: center; gap: var(--sp-md); margin-top: var(--sp-lg); }
    .pagination button { padding: var(--sp-sm) var(--sp-md); border: 1px solid var(--rule); background: var(--paper); border-radius: var(--r-soft); cursor: pointer; }
    .pagination button:disabled { opacity: 0.4; cursor: not-allowed; }
    .pagination span { font-size: var(--fs-sm); color: var(--muted); }

    /* Phones: one gutter, an edge-to-edge list, and the title first with the counts
       under it as plain meta (R-09, R-10). */
    @media (max-width: 767px) {
      .container { margin: 0 auto; padding: 0; }
      .header h1 { font-size: var(--fs-xl); }
      .question-list { gap: 0; margin: 0 calc(-1 * var(--sp-md)); border-top: 1px solid var(--rule); }
      .question-card { flex-direction: column; gap: var(--sp-xs); padding: var(--sp-md); border: none; border-bottom: 1px solid var(--rule); border-radius: 0; background: none; }
      .stats { order: 2; min-width: auto; flex-direction: row; justify-content: flex-start; gap: var(--sp-md); }
      .stat { display: flex; align-items: baseline; gap: var(--sp-xs); }
      .stat-num { font-size: var(--fs-xs); }
      .stat-label { font-size: var(--fs-xs); }
      .card-body h3 { font-size: var(--fs-base); }
      .card-meta { gap: var(--sp-sm); font-size: var(--fs-xs); }
    }
  `]
})
export class QuestionListComponent implements OnInit, OnDestroy {
  questions: QuestionResponse[] = [];
  loading = false;
  error = '';
  currentPage = 0;
  totalPages = 0;
  timeAgo = timeAgo;
  searchQuery = '';
  activeFilter: 'newest' | 'unanswered' = 'newest';
  private searchSubject = new Subject<string>();
  private searchSub: Subscription;

  constructor(
    private qnaService: QnaService,
    private router: Router,
    private anonymousBrowsingService: AnonymousBrowsingService,
    public authService: AuthService
  ) {
    this.searchSub = this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(() => {
      this.currentPage = 0;
      this.loadQuestions();
    });
  }

  ngOnInit(): void {
    this.loadQuestions();
  }

  ngOnDestroy(): void {
    this.searchSub.unsubscribe();
  }

  onSearchChange(): void {
    this.searchSubject.next(this.searchQuery);
  }

  setFilter(filter: 'newest' | 'unanswered'): void {
    this.activeFilter = filter;
    this.currentPage = 0;
    this.loadQuestions();
  }

  loadQuestions(): void {
    this.loading = true;
    this.error = '';
    const q = this.searchQuery.trim() || undefined;
    const filter = q ? undefined : this.activeFilter;
    this.qnaService.listQuestions(this.currentPage, 20, q, filter).subscribe({
      next: (page) => {
        this.questions = page.content;
        this.totalPages = page.totalPages;
        this.loading = false;
      },
      error: () => {
        this.error = 'Could not load questions.';
        this.loading = false;
      }
    });
  }

  goToPage(page: number): void {
    this.currentPage = page;
    this.loadQuestions();
  }

  viewQuestion(id: string): void {
    this.router.navigate(['/questions', id]);
  }

  askQuestion(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    this.router.navigate(['/questions/new']);
  }
}
