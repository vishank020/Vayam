import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { QnaService } from '../../../../core/qna.service';
import { MarkdownEditorComponent } from '../../../shared/markdown-editor/markdown-editor.component';

@Component({
    selector: 'app-ask-question',
    imports: [FormsModule, RouterLink, MarkdownEditorComponent],
    template: `
    <div class="container">
      <div class="card">
        <h1>Ask a question</h1>
        <p class="subtitle">Get help from the community</p>

        <form (ngSubmit)="onSubmit()" #form="ngForm">
          <div class="form-group">
            <label for="title">Title</label>
            <input
              id="title"
              name="title"
              [(ngModel)]="title"
              required
              minlength="5"
              #titleInput="ngModel"
              placeholder="What's your question?"
              />
            @if (titleInput.invalid && titleInput.touched) {
              <small class="error">
                Title must be at least 5 characters
              </small>
            }
          </div>

          <div class="form-group">
            <label for="body">Details</label>
            <app-markdown-editor [(value)]="body" [rows]="6" placeholder="Provide details about your question..."></app-markdown-editor>
            @if (body.length === 0) {
              <small class="error">
                Body is required
              </small>
            }
          </div>

          @if (error) {
            <div class="error-message">{{ error }}</div>
          }

          <button type="submit" [disabled]="form.invalid || !body.trim() || loading" class="btn-primary">
            {{ loading ? 'Posting...' : 'Ask question' }}
          </button>
        </form>

        <p class="footer-text">
          <a routerLink="/questions">&larr; Back to questions</a>
        </p>
      </div>
    </div>
    `,
    styles: [`
    /* a focused task inside the shell: no second 100vh, which made the page always scroll (W5-08) */
    .container { display: flex; justify-content: center; align-items: flex-start; background: var(--paper); }
    .card { background: var(--paper); padding: var(--sp-2xl); border-radius: var(--r-soft); width: 100%; max-width: 600px; }
    h1 { margin: 0 0 var(--sp-xs); font-size: var(--fs-2xl); color: var(--ink); }
    .subtitle { color: var(--muted); margin-bottom: var(--sp-lg); }
    .form-group { margin-bottom: var(--sp-lg); }
    label { display: block; margin-bottom: var(--sp-sm); font-weight: 500; color: var(--ink); }
    input, textarea { width: 100%; padding: var(--sp-sm) var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-soft); font-size: var(--fs-base); box-sizing: border-box; }
    input:focus, textarea:focus { border-color: var(--signal); }
    textarea { resize: vertical; font-family: inherit; }
    .error { color: var(--danger); font-size: var(--fs-sm); margin-top: var(--sp-xs); display: block; }
    .error-message { background: var(--danger-surface); color: var(--danger-strong); padding: var(--sp-sm); border-radius: var(--r-soft); margin-bottom: var(--sp-md); font-size: var(--fs-sm); }
    .btn-primary { width: 100%; padding: var(--sp-md); background: var(--signal); color: var(--on-signal); border: none; border-radius: var(--r-soft); font-size: var(--fs-base); font-weight: 600; cursor: pointer; }
    .btn-primary:hover:not(:disabled) { background: var(--signal-strong); }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
    .footer-text { text-align: center; margin-top: var(--sp-lg); }
    .footer-text a { color: var(--signal); text-decoration: none; font-weight: 500; }
    .footer-text a:hover { text-decoration: underline; }

    @media (max-width: 767px) {
      .container { padding: var(--sp-md); min-height: auto; align-items: flex-start; }
      .card { padding: var(--sp-lg); max-width: 100%; }
      h1 { font-size: var(--fs-xl); }
      input { font-size: var(--fs-base); }
      textarea { font-size: var(--fs-base); min-height: 120px; }
    }
  `]
})
export class AskQuestionComponent {
  title = '';
  body = '';
  error = '';
  loading = false;

  constructor(private qnaService: QnaService, private router: Router) {}

  onSubmit(): void {
    this.loading = true;
    this.error = '';
    this.qnaService.askQuestion({ title: this.title, body: this.body }).subscribe({
      next: (q) => this.router.navigate(['/questions', q.id]),
      error: (err) => { this.error = err.error?.error || 'Could not post question.'; this.loading = false; }
    });
  }
}
