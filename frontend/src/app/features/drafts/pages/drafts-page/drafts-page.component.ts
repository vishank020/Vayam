import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PostService, FeedPostResponse } from '../../../../core/post.service';
import { QnaService, AnswerResponse } from '../../../../core/qna.service';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';

@Component({
    selector: 'app-drafts-page',
    imports: [CommonModule, RouterLink, PostSkeletonComponent],
    template: `
    <div class="drafts-page">
      <h1>Drafts</h1>

      @if (loading) {
        <app-post-skeleton [count]="4"></app-post-skeleton>
      }

      @if (!loading) {
        @if (postDrafts.length > 0) {
          <section class="draft-section">
            <h2>Post drafts</h2>
            @for (d of postDrafts; track d) {
              <div class="draft-item">
                <div class="draft-info">
                  <a [routerLink]="['/posts', d.id, 'edit']" class="draft-title">{{ d.title || 'Untitled' }}</a>
                  <span class="draft-meta">{{ d.updatedAt | date:'short' }}</span>
                </div>
              </div>
            }
          </section>
        }
        @if (answerDrafts.length > 0) {
          <section class="draft-section">
            <h2>Answer drafts</h2>
            @for (d of answerDrafts; track d) {
              <div class="draft-item">
                <div class="draft-info">
                  <a [routerLink]="['/questions', d.questionId]" class="draft-title">{{ d.body | slice:0:80 }}{{ d.body.length > 80 ? '...' : '' }}</a>
                  <span class="draft-meta">{{ d.updatedAt | date:'short' }}</span>
                </div>
              </div>
            }
          </section>
        }
        @if (postDrafts.length === 0 && answerDrafts.length === 0) {
          <div class="empty">
            No drafts yet.
          </div>
        }
      }
    </div>
    `,
    styles: [`
    .drafts-page { max-width: var(--container-feed); margin: var(--sp-xl) auto; padding: 0 var(--sp-md); }
    h1 { margin-bottom: var(--sp-lg); font-size: var(--fs-xl); }
    .loading { text-align: center; color: var(--muted); padding: var(--sp-xl); }
    .draft-section { margin-bottom: var(--sp-xl); }
    .draft-section h2 { font-size: var(--fs-lg); margin-bottom: var(--sp-md); color: var(--ink); }
    .draft-item { display: flex; align-items: center; padding: var(--sp-md); border-radius: var(--r-soft); background: var(--surface); border: 1px solid var(--rule); margin-bottom: var(--sp-sm); }
    .draft-item:hover { border-color: var(--signal); }
    .draft-info { flex: 1; min-width: 0; }
    .draft-title { font-weight: 500; color: var(--ink); text-decoration: none; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .draft-title:hover { color: var(--signal); }
    .draft-meta { font-size: var(--fs-sm); color: var(--muted); }
    .empty { text-align: center; color: var(--muted); padding: var(--sp-2xl) var(--sp-md); }
    @media (max-width: 767px) { .drafts-page { margin: var(--sp-md) auto; } }
  `]
})
export class DraftsPageComponent implements OnInit {
  postDrafts: FeedPostResponse[] = [];
  answerDrafts: AnswerResponse[] = [];
  loading = true;

  constructor(
    private postService: PostService,
    private qnaService: QnaService
  ) {}

  ngOnInit(): void {
    this.postService.getDrafts(0, 50).subscribe({
      next: (res) => { this.postDrafts = res.content || []; this.checkLoaded(); },
      error: () => { this.checkLoaded(); }
    });
    this.qnaService.getAnswerDrafts(0, 50).subscribe({
      next: (res) => { this.answerDrafts = res.content || []; this.checkLoaded(); },
      error: () => { this.checkLoaded(); }
    });
  }

  private loaded = 0;
  private checkLoaded(): void {
    this.loaded++;
    if (this.loaded >= 2) this.loading = false;
  }
}
