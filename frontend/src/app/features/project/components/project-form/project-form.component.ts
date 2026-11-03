import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProjectService, ProjectRequest, ProjectResponse } from '../../../../core/project.service';
import { OverlayDirective } from '../../../../shared/directives/overlay.directive';

@Component({
  selector: 'app-project-form',
  standalone: true,
  imports: [CommonModule, FormsModule, OverlayDirective],
  template: `
    <div class="project-form-overlay" appOverlay (appOverlayClose)="cancel()" (click)="cancel()">
      <div class="project-form" role="dialog" aria-modal="true" aria-labelledby="project-form-title" (click)="$event.stopPropagation()">
        <div class="form-header">
          <h3 id="project-form-title">{{ project ? 'Edit project' : 'Add project' }}</h3>
          <button type="button" class="btn-close" (click)="cancel()" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div class="form-group">
          <label>Title *</label>
          <input [(ngModel)]="form.title" required placeholder="My project" />
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea [(ngModel)]="form.description" rows="3" placeholder="What did you build?"></textarea>
        </div>
        <div class="form-group">
          <label>Tech stack (comma-separated)</label>
          <input [(ngModel)]="form.techStack" placeholder="React, Node.js, PostgreSQL" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Repo URL</label>
            <input [(ngModel)]="form.repoUrl" placeholder="https://github.com/..." />
          </div>
          <div class="form-group">
            <label>Live URL</label>
            <input [(ngModel)]="form.liveUrl" placeholder="https://myapp.com" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Start date</label>
            <input type="date" [(ngModel)]="form.startDate" />
          </div>
          <div class="form-group">
            <label>End date</label>
            <input type="date" [(ngModel)]="form.endDate" />
          </div>
        </div>
        <div class="form-actions">
          <button class="btn-cancel" (click)="cancel()">Cancel</button>
          <button class="btn-save" (click)="save()" [disabled]="!form.title.trim()">Save</button>
        </div>
        <div class="error" *ngIf="error">{{ error }}</div>
      </div>
    </div>
  `,
  styles: [`
    .project-form-overlay {
      position: fixed;
      inset: 0;
      background: var(--scrim);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }
    .project-form {
      background: var(--paper);
      border-radius: var(--r-soft);
      padding: var(--sp-lg);
      width: 90%;
      max-width: 520px;
      max-height: 90dvh;
      overflow-y: auto;
      box-sizing: border-box;
    }
    .form-header { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-sm); margin-bottom: var(--sp-md); }
    .project-form h3 { margin: 0; font-size: var(--fs-lg); }
    .btn-close { display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; background: none; border: none; border-radius: var(--r-round); color: var(--muted); cursor: pointer; }
    .btn-close:hover { background: var(--hover); color: var(--ink); }
    /* Phones: a full-screen sheet (R-11). */
    @media (max-width: 767px) {
      .project-form {
        width: 100%; max-width: none; height: 100%; max-height: none; border-radius: 0;
        padding: calc(var(--sp-md) + var(--safe-top)) var(--sp-md) calc(var(--sp-md) + var(--safe-bottom));
      }
      .form-row { flex-direction: column; gap: 0; }
    }
    .form-group { margin-bottom: var(--sp-md); }
    .form-group label {
      display: block;
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--muted);
      margin-bottom: var(--sp-xs);
    }
    .form-group input, .form-group textarea {
      width: 100%;
      padding: var(--sp-sm);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      font-size: var(--fs-base); /* 16px: no zoom on focus in iOS (A-21) */
      box-sizing: border-box;
    }
    .form-group textarea { resize: vertical; }
    .form-row { display: flex; gap: var(--sp-md); }
    .form-row .form-group { flex: 1; }
    .form-actions { display: flex; gap: var(--sp-sm); justify-content: flex-end; margin-top: var(--sp-md); }
    .btn-cancel {
      padding: var(--sp-sm) var(--sp-md);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      background: var(--paper);
      cursor: pointer;
    }
    .btn-save {
      padding: var(--sp-sm) var(--sp-md);
      border: none;
      border-radius: var(--r-soft);
      background: var(--signal);
      color: var(--on-signal);
      font-weight: 600;
      cursor: pointer;
    }
    .btn-save:disabled { opacity: 0.5; cursor: not-allowed; }
    .error { color: var(--danger); font-size: var(--fs-sm); margin-top: var(--sp-sm); }
  `]
})
export class ProjectFormComponent implements OnInit {
  @Input() project: ProjectResponse | null = null;
  @Output() saved = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  form: ProjectRequest = { title: '' };
  error = '';

  constructor(private projectService: ProjectService) {}

  ngOnInit(): void {
    if (this.project) {
      this.form = {
        title: this.project.title,
        description: this.project.description,
        techStack: this.project.techStack,
        repoUrl: this.project.repoUrl,
        liveUrl: this.project.liveUrl,
        startDate: this.project.startDate,
        endDate: this.project.endDate
      };
    }
  }

  save(): void {
    this.error = '';
    const obs = this.project
      ? this.projectService.updateProject(this.project.id, this.form)
      : this.projectService.createProject(this.form);
    obs.subscribe({
      next: () => this.saved.emit(),
      error: () => this.error = 'Could not save project.'
    });
  }

  cancel(): void {
    this.cancelled.emit();
  }
}
