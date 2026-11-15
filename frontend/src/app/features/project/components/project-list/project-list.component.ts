import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { ProjectService, ProjectResponse } from '../../../../core/project.service';
import { PostSkeletonComponent } from '../../../../shared/components/post-skeleton.component';

@Component({
    selector: 'app-project-list',
    imports: [FormsModule, PostSkeletonComponent],
    template: `
    @if (projects.length > 0) {
      <div class="project-list">
        @for (project of projects; track project) {
          <div class="project-card">
            <div class="project-header">
              <h3 class="project-title">{{ project.title }}</h3>
              @if (project.startDate || project.endDate) {
                <div class="project-dates">
                  {{ project.startDate || '?' }} – {{ project.endDate || 'Present' }}
                </div>
              }
              @if (editable) {
                <div class="project-actions">
                  <button class="btn-sm btn-edit" (click)="edit.emit(project)">Edit</button>
                  <button class="btn-sm btn-delete" (click)="delete.emit(project)">Delete</button>
                </div>
              }
            </div>
            @if (project.description) {
              <p class="project-description">{{ project.description }}</p>
            }
            @if (project.techStack) {
              <div class="project-tech">
                @for (tech of parseTech(project.techStack); track tech) {
                  <span class="tech-tag">{{ tech }}</span>
                }
              </div>
            }
            @if (project.repoUrl || project.liveUrl) {
              <div class="project-links">
                @if (project.repoUrl) {
                  <a [href]="project.repoUrl" target="_blank" class="project-link">Repo</a>
                }
                @if (project.liveUrl) {
                  <a [href]="project.liveUrl" target="_blank" class="project-link">Live</a>
                }
              </div>
            }
          </div>
        }
      </div>
    }
    @if (projects.length === 0 && !loading) {
      <div class="empty">
        @if (!editable) {
          <p>No projects yet.</p>
        }
        @if (editable) {
          <p>No projects yet. Add your first project.</p>
        }
      </div>
    }
    @if (loading) {
      <app-post-skeleton [count]="3"></app-post-skeleton>
    }
    `,
    styles: [`
    .project-list { display: flex; flex-direction: column; gap: var(--sp-md); }
    .project-card {
      background: var(--paper);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      padding: var(--sp-lg);
      text-align: left;
    }
    .project-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--sp-sm);
    }
    .project-title { margin: 0; font-size: var(--fs-lg); color: var(--ink); }
    .project-dates { font-size: var(--fs-sm); color: var(--muted); margin-top: var(--sp-xs); }
    .project-actions { display: flex; gap: var(--sp-xs); flex-shrink: 0; }
    .btn-sm {
      padding: var(--sp-xs) var(--sp-sm);
      border-radius: var(--r-soft);
      border: 1px solid var(--rule);
      font-size: var(--fs-xs);
      font-weight: 600;
      cursor: pointer;
      background: var(--paper);
    }
    .btn-edit { color: var(--signal); }
    .btn-delete { color: var(--danger); }
    .btn-sm:hover { background: var(--paper); }
    .project-description {
      color: var(--muted);
      font-size: var(--fs-sm);
      margin: var(--sp-sm) 0;
      line-height: 1.4;
    }
    .project-tech { display: flex; flex-wrap: wrap; gap: var(--sp-xs); margin: var(--sp-sm) 0; }
    .tech-tag {
      background: var(--hover);
      color: var(--signal);
      font-size: var(--fs-xs);
      padding: var(--sp-xs) var(--sp-sm);
      border-radius: var(--r-soft);
    }
    .project-links { display: flex; gap: var(--sp-md); }
    .project-link {
      color: var(--signal);
      font-size: var(--fs-sm);
      font-weight: 600;
      text-decoration: none;
    }
    .project-link:hover { text-decoration: underline; }
    .empty, .loading { color: var(--muted); padding: var(--sp-md) 0; font-size: var(--fs-sm); }
  `]
})
export class ProjectListComponent implements OnInit {
  @Input() userId!: string;
  @Input() editable = false;
  @Input() refreshTrigger = 0;
  @Output() edit = new EventEmitter<ProjectResponse>();
  @Output() delete = new EventEmitter<ProjectResponse>();

  projects: ProjectResponse[] = [];
  loading = false;

  constructor(private projectService: ProjectService) {}

  ngOnInit(): void {
    this.loadProjects();
  }

  ngOnChanges(): void {
    this.loadProjects();
  }

  loadProjects(): void {
    this.loading = true;
    const obs = this.editable
      ? this.projectService.getMyProjects()
      : this.projectService.getUserProjects(this.userId);
    obs.subscribe({
      next: (data) => { this.projects = data; this.loading = false; },
      error: () => { this.loading = false; }
    });
  }

  parseTech(techStack: string): string[] {
    return techStack.split(',').map(t => t.trim()).filter(t => t.length > 0);
  }
}
