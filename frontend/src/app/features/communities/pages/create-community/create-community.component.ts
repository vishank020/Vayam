import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CommunityService } from '../../../../core/community.service';

@Component({
  selector: 'app-create-community',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="container">
      <div class="card">
        <h1>Create Community</h1>
        <p class="subtitle">Start a new community for people to join</p>

        <form (ngSubmit)="onSubmit()" #form="ngForm">
          <div class="form-group">
            <label for="name">Community Name</label>
            <input
              id="name"
              name="name"
              [(ngModel)]="name"
              (ngModelChange)="onNameChange($event)"
              required
              minlength="2"
              #nameInput="ngModel"
              placeholder="e.g. React Developers"
            />
            <small *ngIf="nameInput.invalid && nameInput.touched" class="error">
              Name must be at least 2 characters
            </small>
          </div>

          <div class="form-group">
            <label for="slug">Community URL slug</label>
            <div class="slug-input-wrapper">
              <span class="slug-prefix">c/</span>
              <input
                id="slug"
                name="slug"
                [(ngModel)]="slug"
                (ngModelChange)="onSlugChange($event)"
                required
                placeholder="react-developers"
              />
            </div>
            <small class="slug-preview">
              URL Preview: <strong>c/{{ slug || 'your-slug' }}</strong>
            </small>
          </div>

          <div class="form-group">
            <label for="description">Description (optional)</label>
            <textarea
              id="description"
              name="description"
              [(ngModel)]="description"
              placeholder="What is this community about?"
              rows="3"
            ></textarea>
          </div>

          <div class="form-group">
            <label>Visibility</label>
            <div class="radio-group">
              <label class="radio">
                <input type="radio" name="visibility" [(ngModel)]="visibility" value="PUBLIC" />
                <div>
                  <strong>Public</strong>
                  <small>Anyone can see and join</small>
                </div>
              </label>
              <label class="radio">
                <input type="radio" name="visibility" [(ngModel)]="visibility" value="PRIVATE" />
                <div>
                  <strong>Private</strong>
                  <small>Invite-only, hidden from non-members</small>
                </div>
              </label>
            </div>
          </div>

          <div *ngIf="error" class="error-message">{{ error }}</div>

          <button type="submit" [disabled]="form.invalid || loading" class="btn-primary">
            {{ loading ? 'Creating...' : 'Create Community' }}
          </button>
        </form>

        <p class="footer-text">
          <a routerLink="/communities">&larr; Back to communities</a>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .container {
      display: flex; justify-content: center; align-items: center; min-height: 100vh; background: var(--bg-main);
    }
    .card {
      background: var(--bg-elevated); border: 1px solid var(--border-color); padding: var(--sp-2xl); border-radius: var(--r-soft);
      width: 100%; max-width: 480px;
    }
    h1 { margin: 0 0 var(--sp-xs); font-size: var(--fs-2xl); color: var(--text-main); }
    .subtitle { color: var(--text-muted); margin-bottom: var(--sp-lg); }
    .form-group { margin-bottom: var(--sp-lg); }
    label { display: block; margin-bottom: var(--sp-sm); font-weight: 500; color: var(--text-main); }
    input, textarea {
      width: 100%; padding: var(--sp-sm) var(--sp-md); border: 1px solid var(--border-color); border-radius: var(--r-soft);
      font-size: var(--fs-base); box-sizing: border-box;
    }
    input:focus, textarea:focus {
      border-color: var(--primary);
    }
    textarea { resize: vertical; font-family: inherit; }
    .slug-input-wrapper {
      display: flex; align-items: center; gap: var(--sp-sm);
    }
    .slug-prefix {
      font-size: var(--fs-lg); color: var(--text-muted); font-weight: 700;
    }
    .slug-preview {
      display: block; margin-top: var(--sp-xs); font-size: var(--fs-sm); color: var(--text-muted);
    }
    .radio-group { display: flex; flex-direction: column; gap: var(--sp-sm); }
    .radio {
      display: flex; align-items: flex-start; gap: var(--sp-sm); padding: var(--sp-md);
      border: 1px solid var(--border-color); border-radius: var(--r-soft); cursor: pointer; transition: border-color 0.2s;
    }
    .radio:hover { border-color: var(--primary); }
    .radio input[type="radio"] { margin-top: var(--sp-xs); width: auto; }
    .radio strong { display: block; font-size: var(--fs-sm); }
    .radio small { color: var(--text-muted); font-size: var(--fs-sm); }
    .error { color: #e74c3c; font-size: var(--fs-sm); margin-top: var(--sp-xs); display: block; }
    .error-message {
      background: #fde8e8; color: #c0392b; padding: var(--sp-sm); border-radius: var(--r-soft);
      margin-bottom: var(--sp-md); font-size: var(--fs-sm);
    }
    .btn-primary {
      width: 100%; padding: var(--sp-md); background: var(--primary); color: white; border: none;
      border-radius: var(--r-soft); font-size: var(--fs-base); font-weight: 600; cursor: pointer;
    }
    .btn-primary:hover:not(:disabled) { background: #3a5ce5; }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
    .footer-text { text-align: center; margin-top: var(--sp-lg); }
    .footer-text a { color: var(--accent-color); text-decoration: none; font-weight: 500; }
    .footer-text a:hover { text-decoration: underline; }
  `]
})
export class CreateCommunityComponent {
  name = '';
  slug = '';
  description = '';
  visibility = 'PUBLIC';
  error = '';
  loading = false;
  isSlugCustomized = false;

  constructor(
    private communityService: CommunityService,
    private router: Router
  ) {}

  slugify(text: string): string {
    return text.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  onNameChange(newName: string): void {
    if (!this.isSlugCustomized) {
      this.slug = this.slugify(newName);
    }
  }

  onSlugChange(newSlug: string): void {
    this.isSlugCustomized = true;
    this.slug = newSlug.toLowerCase().replace(/[^a-z0-9-]/g, '');
  }

  onSubmit(): void {
    this.loading = true;
    this.error = '';
    this.communityService.create({
      name: this.name,
      slug: this.slug || undefined,
      description: this.description || undefined,
      visibility: this.visibility
    }).subscribe({
      next: (community) => {
        this.router.navigate(['/c', community.slug]);
      },
      error: (err) => {
        this.error = err.error?.error || 'Failed to create community.';
        this.loading = false;
      }
    });
  }
}
