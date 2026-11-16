import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { FormsModule } from '@angular/forms';
import { renderMarkdown } from '../../../../core/markdown';
import { QnaService, QuestionResponse, AnswerResponse } from '../../../../core/qna.service';
import { AnonymousBrowsingService } from '../../../../core/anonymous-browsing.service';
import { SeoService } from '../../../../core/seo.service';
import { PostDetailSkeletonComponent } from '../../../../shared/components/post-detail-skeleton.component';
import { timeAgo } from '../../../../core/time-ago';

@Component({
    selector: 'app-question-detail',
    imports: [FormsModule, PostDetailSkeletonComponent],
    template: `
    <div class="container">
      @if (loading) {
        <app-post-detail-skeleton></app-post-detail-skeleton>
      }
      @if (error) {
        <div class="error-message">{{ error }}</div>
      }

      @if (!loading && question) {
        <div class="detail">
          <div class="question-header">
            @if (!isEditingQuestion) {
              <div>
                <h1>{{ question.title }}</h1>
              </div>
            }
            @if (isEditingQuestion) {
              <div>
                <input [(ngModel)]="qEditTitle" class="edit-title-input" placeholder="Question title" />
              </div>
            }
            <div class="meta">
              <span>Asked by &#64;{{ question.authorUsername }}</span>
              <span>{{ timeAgo(question.createdAt) }}</span>
              <span>{{ question.answerCount }} {{ question.answerCount === 1 ? 'answer' : 'answers' }}</span>
            </div>
            <div class="question-actions">
              @if (question.isAuthor && !isEditingQuestion) {
                <button class="btn-edit" (click)="startEditQuestion()">Edit</button>
              }
              @if (question.isAuthor && !isEditingQuestion) {
                <button class="btn-danger" (click)="deleteQuestion()">Delete</button>
              }
            </div>
            @if (isEditingQuestion) {
              <div class="edit-actions">
                <button class="btn-primary" (click)="saveEditQuestion()" [disabled]="!qEditTitle.trim() || !qEditBody.trim()">Save</button>
                <button class="btn-draft" (click)="cancelEditQuestion()">Cancel</button>
              </div>
            }
          </div>
          <div class="question-content">
            <div class="vote-col">
              <button class="vote-btn upvote" aria-label="Upvote" [class.voted]="question.currentUserVote === 1" [disabled]="question.isAuthor" (click)="voteQuestion(1)">&#9650;</button>
              <span class="vote-count">{{ question.voteCount }}</span>
              <button class="vote-btn downvote" aria-label="Downvote" [class.voted]="question.currentUserVote === -1" [disabled]="question.isAuthor" (click)="voteQuestion(-1)">&#9660;</button>
            </div>
            <div class="question-body-col">
              @if (!isEditingQuestion) {
                <div class="question-body" [innerHTML]="renderMarkdown(question.body)"></div>
              }
              @if (isEditingQuestion) {
                <div class="question-body-edit">
                  <textarea [(ngModel)]="qEditBody" rows="6" placeholder="Question body"></textarea>
                </div>
              }
            </div>
          </div>
          <div class="answers-section">
            <h3>{{ question.answers.length }} {{ question.answers.length === 1 ? 'Answer' : 'Answers' }}</h3>
            @if (question.answers.length === 0) {
              <div class="empty-section">No answers yet.</div>
            }
            @for (a of question.answers; track a) {
              <div class="answer" [class.accepted]="a.isAccepted">
                <div class="vote-col">
                  <button class="vote-btn upvote" aria-label="Upvote" [class.voted]="a.currentUserVote === 1" [disabled]="a.isAuthor" (click)="voteOnAnswer(a.id, 1)">&#9650;</button>
                  <span class="vote-count">{{ a.voteCount }}</span>
                  <button class="vote-btn downvote" aria-label="Downvote" [class.voted]="a.currentUserVote === -1" [disabled]="a.isAuthor" (click)="voteOnAnswer(a.id, -1)">&#9660;</button>
                </div>
                <div class="answer-body-col">
                  @if (editingAnswerId !== a.id) {
                    <div class="answer-body" [innerHTML]="renderMarkdown(a.body)"></div>
                  }
                  @if (editingAnswerId === a.id) {
                    <div class="answer-edit">
                      <textarea [(ngModel)]="editBody" rows="4"></textarea>
                      <div class="edit-actions">
                        <button class="btn-primary" (click)="saveEditAnswer(a.id)" [disabled]="!editBody.trim()">Save</button>
                        <button class="btn-draft" (click)="cancelEditAnswer()">Cancel</button>
                      </div>
                    </div>
                  }
                  <div class="answer-meta">
                    <span>Answered by &#64;{{ a.authorUsername }}</span>
                    <span>{{ timeAgo(a.createdAt) }}</span>
                    @if (a.isAccepted) {
                      <span class="accepted-badge">Accepted</span>
                    }
                    @if (question.isAuthor && !a.isAccepted) {
                      <button class="btn-accept" (click)="acceptAnswer(a.id)">Accept</button>
                    }
                    @if (a.isAuthor && editingAnswerId !== a.id) {
                      <button class="btn-edit" (click)="startEditAnswer(a)">Edit</button>
                    }
                    @if (a.isAuthor) {
                      <button class="btn-danger" (click)="deleteAnswer(a.id)">Delete</button>
                    }
                  </div>
                </div>
              </div>
            }
            <div class="your-answer your-answer-desktop">
              <h4>Your answer</h4>
              <textarea [(ngModel)]="answerBody" placeholder="Write your answer..." rows="4"></textarea>
              <div class="answer-actions">
                <button class="btn-draft" (click)="saveAnswerDraft()" [disabled]="submitting">
                  {{ submitting ? 'Saving...' : 'Save draft' }}
                </button>
                <button class="btn-primary" (click)="submitAnswer()" [disabled]="!answerBody.trim() || submitting">
                  {{ submitting ? 'Posting...' : 'Post answer' }}
                </button>
              </div>
            </div>
            <div class="your-answer your-answer-mobile">
              @if (!showAnswerForm) {
                <button class="btn-toggle-answer" (click)="showAnswerForm = true">Write an answer</button>
              }
              @if (showAnswerForm) {
                <div>
                  <h4>Your answer</h4>
                  <textarea [(ngModel)]="answerBody" placeholder="Write your answer..." rows="4"></textarea>
                  <div class="answer-actions">
                    <button class="btn-draft" (click)="saveAnswerDraft()" [disabled]="submitting">
                      {{ submitting ? 'Saving...' : 'Save draft' }}
                    </button>
                    <button class="btn-primary" (click)="submitAnswer()" [disabled]="!answerBody.trim() || submitting">
                      {{ submitting ? 'Posting...' : 'Post answer' }}
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      }
    </div>
    `,
    styles: [`
    .container { max-width: var(--container-feed); margin: var(--sp-xl) auto; padding: 0 var(--sp-md); }
    .back-link { color: var(--signal); text-decoration: none; font-size: var(--fs-sm); display: inline-block; margin-bottom: var(--sp-md); }
    .back-link:hover { text-decoration: underline; }
    .loading { text-align: center; color: var(--muted); padding: var(--sp-xl); }
    .error-message { background: var(--danger-surface); color: var(--danger); padding: var(--sp-sm); border-radius: var(--r-soft); margin-bottom: var(--sp-md); font-size: var(--fs-sm); }
    .detail { background: var(--surface); border-radius: var(--r-soft); border: 1px solid var(--rule); padding: var(--sp-lg); }
    .question-header { margin-bottom: var(--sp-md); }
    .question-header h1 { margin: 0 0 var(--sp-sm); font-family: var(--font-read); font-weight: 600; font-size: var(--fs-2xl); color: var(--ink); }
    .meta { display: flex; gap: var(--sp-md); font-size: var(--fs-sm); color: var(--muted); margin-bottom: var(--sp-md); flex-wrap: wrap; }
    .btn-danger { padding: var(--sp-sm) var(--sp-md); background: var(--danger); color: var(--on-danger); border: none; border-radius: var(--r-soft); font-size: var(--fs-sm); cursor: pointer; }
    .btn-danger:hover { background: var(--danger-strong); }
    .question-body { padding: var(--sp-md) 0; border-bottom: 1px solid var(--rule); font-family: var(--font-read); font-size: var(--fs-lg); line-height: var(--lh-read); max-width: var(--measure); color: var(--ink); white-space: pre-wrap; }
    .answers-section { margin-top: var(--sp-lg); }
    .answers-section h3 { margin: 0 0 var(--sp-md); font-size: var(--fs-lg); color: var(--ink); }
    .empty-section { color: var(--muted); font-size: var(--fs-sm); padding: var(--sp-md) 0; }
    .answer { display: flex; gap: var(--sp-sm); padding: var(--sp-md); background: var(--paper); border-radius: var(--r-soft); margin-bottom: var(--sp-md); border-left: 3px solid var(--rule); }
    .answer.accepted { border-left-color: var(--success-strong); background: var(--success-surface); }
    .answer-body { margin-bottom: var(--sp-sm); font-family: var(--font-read); font-size: var(--fs-lg); line-height: var(--lh-read); max-width: var(--measure); color: var(--ink); white-space: pre-wrap; }
    .answer-meta { display: flex; align-items: center; gap: var(--sp-md); font-size: var(--fs-sm); color: var(--muted); flex-wrap: wrap; }
    .accepted-badge { background: var(--success-strong); color: var(--paper); padding: var(--sp-xs) var(--sp-sm); border-radius: var(--r-soft); font-size: var(--fs-xs); font-weight: 500; }
    .btn-accept { padding: var(--sp-xs) var(--sp-sm); background: var(--signal); color: var(--on-signal); border: none; border-radius: var(--r-soft); font-size: var(--fs-xs); cursor: pointer; }
    .btn-accept:hover { background: var(--signal-strong); }
    .btn-edit { padding: var(--sp-xs) var(--sp-sm); background: transparent; color: var(--signal); border: 1px solid var(--signal); border-radius: var(--r-soft); font-size: var(--fs-xs); cursor: pointer; }
    .btn-edit:hover { background: var(--signal); color: var(--on-signal); }
    .answer-edit { margin-bottom: var(--sp-sm); }
    .edit-actions { display: flex; gap: var(--sp-sm); margin-top: var(--sp-sm); }
    .question-actions { display: flex; gap: var(--sp-sm); flex-wrap: wrap; margin-top: var(--sp-sm); }
    .edit-title-input { width: 100%; padding: var(--sp-sm) var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-soft); font-size: var(--fs-lg); font-weight: 600; box-sizing: border-box; font-family: inherit; background: var(--paper); color: var(--ink); margin-bottom: var(--sp-sm); }
    .edit-title-input:focus { border-color: var(--signal); }
    .question-body-edit { padding: var(--sp-md) 0; border-bottom: 1px solid var(--rule); }
    .question-content { display: flex; gap: var(--sp-md); padding-bottom: var(--sp-md); border-bottom: 1px solid var(--rule); }
    .question-body-col { flex: 1; min-width: 0; }
    .question-body { padding: 0; line-height: var(--lh-read); color: var(--ink); white-space: pre-wrap; border-bottom: none; }
    .answer-body-col { flex: 1; min-width: 0; }
    .vote-col { display: flex; flex-direction: column; align-items: center; gap: var(--sp-xs); min-width: 36px; padding-top: var(--sp-xs); }
    .vote-btn { background: none; border: none; cursor: pointer; padding: 0; font-size: var(--fs-base); line-height: 1; color: var(--muted); width: 28px; height: 24px; display: flex; align-items: center; justify-content: center; border-radius: var(--r-soft); }
    .vote-btn:hover:not(:disabled) { background: var(--surface); }
    .vote-btn:disabled { opacity: 0.3; cursor: not-allowed; }
    .vote-btn.upvote.voted { color: var(--signal); }
    .vote-btn.downvote.voted { color: var(--ink); }
    .vote-count { font-size: var(--fs-sm); font-weight: 700; color: var(--ink); line-height: 1; }
    .your-answer { margin-top: var(--sp-lg); padding-top: var(--sp-md); border-top: 1px solid var(--rule); }
    .your-answer h4 { margin: 0 0 var(--sp-sm); color: var(--ink); }
    textarea { width: 100%; padding: var(--sp-sm) var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-soft); font-size: var(--fs-base); box-sizing: border-box; resize: vertical; font-family: inherit; margin-bottom: var(--sp-md); background: var(--paper); color: var(--ink); }
    textarea:focus { border-color: var(--signal); }
    .answer-actions { display: flex; gap: var(--sp-sm); align-items: center; }
    .btn-draft { padding: var(--sp-sm) var(--sp-lg); border: 1px solid var(--rule); border-radius: var(--r-soft); background: transparent; color: var(--muted); cursor: pointer; font-size: var(--fs-base); }
    .btn-draft:hover { background: var(--hover); }
    .btn-primary { padding: var(--sp-sm) var(--sp-lg); background: var(--signal); color: var(--on-signal); border: none; border-radius: var(--r-soft); font-size: var(--fs-base); font-weight: 600; cursor: pointer; }
    .btn-primary:hover:not(:disabled) { background: var(--signal-strong); }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
    .your-answer-mobile { display: none; }
    .btn-toggle-answer { display: none; }

    @media (max-width: 767px) {
      /* One gutter (main's): the question runs edge to edge with hairlines (R-09). */
      .container { margin: 0 auto; padding: 0; }
      .detail { margin: 0 calc(-1 * var(--sp-md)); padding: var(--sp-md); border-radius: var(--r-flat); border-left: none; border-right: none; }
      .question-header h1 { font-size: var(--fs-xl); }
      .meta { gap: var(--sp-sm); font-size: var(--fs-sm); }
      .answer { padding: var(--sp-md); border-left-width: 8px; }
      .answer-meta { gap: var(--sp-sm); font-size: var(--fs-xs); }
      /* Votes in a row under the body, as the feed action bar, so the text gets the width (R-09). */
      .question-content, .answer { flex-direction: column; }
      .question-content .vote-col, .answer .vote-col { order: 2; flex-direction: row; align-self: flex-start; min-width: 0; padding-top: 0; }
      .vote-btn { width: 44px; height: 44px; }
      .btn-accept, .btn-edit { width: 100%; text-align: center; }
      .your-answer-desktop { display: none; }
      .your-answer-mobile { display: block; }
      .btn-toggle-answer { display: block; width: 100%; padding: var(--sp-md); border: 2px dashed var(--rule); background: transparent; color: var(--muted); border-radius: var(--r-soft); font-size: var(--fs-base); font-weight: 600; cursor: pointer; }
      .answer-actions { flex-direction: column; gap: var(--sp-sm); }
      .answer-actions .btn-primary,
      .answer-actions .btn-draft { width: 100%; text-align: center; }
    }
  `]
})
export class QuestionDetailComponent implements OnInit {
  question: QuestionResponse | null = null;
  answerBody = '';
  showAnswerForm = false;
  loading = false;
  submitting = false;
  error = '';
  editingAnswerId: string | null = null;
  editBody = '';
  isEditingQuestion = false;
  qEditTitle = '';
  qEditBody = '';
  timeAgo = timeAgo;
  private questionId = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private qnaService: QnaService,
    private anonymousBrowsingService: AnonymousBrowsingService,
    private seoService: SeoService
  ) {}

  ngOnInit(): void {
    this.questionId = this.route.snapshot.paramMap.get('id') || '';
    if (!this.questionId) { this.error = 'Question not found.'; return; }
    this.loadQuestion();
  }

  loadQuestion(): void {
    this.loading = true;
    this.error = '';
    this.qnaService.getQuestion(this.questionId).subscribe({
      next: (q) => {
        this.question = q;
        this.loading = false;
        const desc = q.body.length > 150 ? q.body.substring(0, 150).trim() + '...' : q.body;
        this.seoService.updateMeta(`${q.title} | Vayam`, desc);
      },
      error: () => { this.error = 'Could not load question.'; this.loading = false; }
    });
  }

  saveAnswerDraft(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.answerBody.trim()) return;
    this.submitting = true;
    this.qnaService.answerQuestion(this.questionId, { body: this.answerBody, saveAsDraft: true }).subscribe({
      next: () => { this.answerBody = ''; this.submitting = false; },
      error: () => { this.error = 'Could not save draft.'; this.submitting = false; }
    });
  }

  submitAnswer(): void {
    if (!this.anonymousBrowsingService.interceptAction()) return;
    if (!this.answerBody.trim()) return;
    this.submitting = true;
    this.qnaService.answerQuestion(this.questionId, { body: this.answerBody }).subscribe({
      next: () => { this.answerBody = ''; this.loadQuestion(); this.submitting = false; },
      error: () => { this.error = 'Could not post answer.'; this.submitting = false; }
    });
  }

  acceptAnswer(answerId: string): void {
    this.qnaService.acceptAnswer(this.questionId, answerId).subscribe({
      next: () => this.loadQuestion(),
      error: () => this.error = 'Could not accept answer.'
    });
  }

  deleteQuestion(): void {
    if (!confirm('Delete this question?')) return;
    this.qnaService.deleteQuestion(this.questionId).subscribe({
      next: () => this.router.navigate(['/questions']),
      error: () => this.error = 'Could not delete question.'
    });
  }

  deleteAnswer(answerId: string): void {
    if (!confirm('Delete this answer?')) return;
    this.qnaService.deleteAnswer(this.questionId, answerId).subscribe({
      next: () => {
        if (this.question) {
          this.question.answers = this.question.answers.filter(a => a.id !== answerId);
        }
      },
      error: () => this.error = 'Could not delete answer.'
    });
  }

  startEditQuestion(): void {
    if (!this.question) return;
    this.isEditingQuestion = true;
    this.qEditTitle = this.question.title;
    this.qEditBody = this.question.body;
  }

  cancelEditQuestion(): void {
    this.isEditingQuestion = false;
    this.qEditTitle = '';
    this.qEditBody = '';
  }

  saveEditQuestion(): void {
    if (!this.question) return;
    this.qnaService.updateQuestion(this.questionId, this.qEditTitle, this.qEditBody).subscribe({
      next: (updated) => {
        if (this.question) {
          this.question.title = updated.title;
          this.question.body = updated.body;
        }
        this.cancelEditQuestion();
      },
      error: () => this.error = 'Could not save question.'
    });
  }

  voteQuestion(direction: number): void {
    if (!this.question) return;
    this.qnaService.voteQuestion(this.questionId, direction).subscribe({
      next: (res) => {
        if (this.question) {
          this.question.voteCount = res.voteCount;
          this.question.currentUserVote = res.currentUserVote;
        }
      },
      error: () => this.error = 'Could not vote.'
    });
  }

  voteOnAnswer(answerId: string, direction: number): void {
    this.qnaService.voteAnswer(this.questionId, answerId, direction).subscribe({
      next: (res) => {
        const answer = this.question?.answers.find(a => a.id === answerId);
        if (answer) {
          answer.voteCount = res.voteCount;
          answer.currentUserVote = res.currentUserVote;
        }
      },
      error: () => this.error = 'Could not vote.'
    });
  }

  renderMarkdown(text: string): string {
    return renderMarkdown(text || '');
  }

  startEditAnswer(answer: AnswerResponse): void {
    this.editingAnswerId = answer.id;
    this.editBody = answer.body;
  }

  cancelEditAnswer(): void {
    this.editingAnswerId = null;
    this.editBody = '';
  }

  saveEditAnswer(answerId: string): void {
    this.qnaService.updateAnswer(this.questionId, answerId, { body: this.editBody }).subscribe({
      next: (updated) => {
        if (this.question) {
          const idx = this.question.answers.findIndex(a => a.id === answerId);
          if (idx !== -1) {
            this.question.answers[idx] = updated;
          }
        }
        this.cancelEditAnswer();
      },
      error: () => this.error = 'Could not save answer.'
    });
  }
}
