import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../../../core/admin.service';
import { SentenceCasePipe } from '../../../../core/sentence-case.pipe';
import { ToastService } from '../../../../core/toast.service';
import { AdminSkeletonComponent } from '../../../../shared/components/admin-skeleton.component';

@Component({
    selector: 'app-admin-page',
    imports: [CommonModule, FormsModule, AdminSkeletonComponent, SentenceCasePipe],
    template: `
    <div class="admin-container">
      <div class="admin-header">
        <h1>Admin</h1>
        <nav class="admin-tabs">
          <button [class.active]="activeTab === 'reports'" (click)="activeTab = 'reports'; loadReports()">Reports queue</button>
          <button [class.active]="activeTab === 'users'" (click)="activeTab = 'users'">User lookup</button>
        </nav>
      </div>

      <!-- Reports queue Tab -->
      @if (activeTab === 'reports') {
        <div class="tab-content">
          <div class="filter-bar">
            <button class="filter-btn" [class.active]="reportFilter === 'OPEN'" (click)="reportFilter = 'OPEN'; loadReports()">Open</button>
            <button class="filter-btn" [class.active]="reportFilter === 'RESOLVED'" (click)="reportFilter = 'RESOLVED'; loadReports()">Resolved</button>
          </div>
          @if (reportsLoading) {
            <app-admin-skeleton></app-admin-skeleton>
          }
          @if (!reportsLoading && reports.length > 0) {
            <div class="table-wrapper">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>Reporter</th>
                    <th>Reported user</th>
                    <th>Reason</th>
                    <th>Post</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (report of reports; track report) {
                    <tr>
                      <td>{{ report.reporter?.username || '-' }}</td>
                      <td>{{ report.reportedUser?.username || '-' }}</td>
                      <td class="reason-cell">{{ report.reason }}</td>
                      <td>{{ report.reportedPost?.title || '-' }}</td>
                      <td class="date-cell">{{ report.createdAt | date:'short' }}</td>
                      <td>
                        @if (report.status === 'OPEN') {
                          <button class="btn-resolve" (click)="resolveReport(report)" [disabled]="resolvingId === report.id">
                            {{ resolvingId === report.id ? 'Resolving...' : 'Resolve' }}
                          </button>
                        }
                        @if (report.status !== 'OPEN') {
                          <span class="resolved-badge">Resolved</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
              @if (reports.length < reportsTotal) {
                <button class="btn-load-more" (click)="loadMoreReports()">Load more</button>
              }
            </div>
          }
          @if (!reportsLoading && reports.length === 0) {
            <div class="empty-state">
              <p>No {{ reportFilter.toLowerCase() }} reports.</p>
            </div>
          }
        </div>
      }

      <!-- User lookup Tab -->
      @if (activeTab === 'users') {
        <div class="tab-content">
          <div class="search-bar">
            <input type="text" [(ngModel)]="userQuery" placeholder="Search by username..." class="search-input" (keydown.enter)="searchUsers()" />
            <button class="btn-search" (click)="searchUsers()" [disabled]="!userQuery.trim()">Search</button>
          </div>
          @if (usersLoading) {
            <app-admin-skeleton></app-admin-skeleton>
          }
          @if (!usersLoading && users.length > 0) {
            <div class="table-wrapper">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Display name</th>
                    <th>Role</th>
                    <th>Open reports</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (user of users; track user) {
                    <tr>
                      <td>{{ user.username }}</td>
                      <td>{{ user.displayName }}</td>
                      <td><span class="role-tag" [class.admin]="user.role === 'ADMIN'">{{ user.role | sentenceCase }}</span></td>
                      <td>{{ user.openReportCount }}</td>
                      <td>
                        <button class="btn-action" (click)="viewUserReports(user)">
                          View reports
                        </button>
                        <button class="btn-action" [class.muted]="user._muted" (click)="toggleMuteUser(user)" [disabled]="mutingId === user.id">
                          {{ mutingId === user.id ? '...' : (user._muted ? 'Unmute' : 'Mute') }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
              @if (users.length < usersTotal) {
                <button class="btn-load-more" (click)="loadMoreUsers()">Load more</button>
              }
            </div>
          }
          @if (!usersLoading && users.length === 0 && searched) {
            <div class="empty-state">
              <p>No users found.</p>
            </div>
          }
        </div>
      }
    </div>
    `,
    styles: [`
    .admin-container { max-width: var(--container-wide); margin: var(--sp-xl) auto; padding: 0 var(--sp-md); }
    .admin-header { margin-bottom: var(--sp-xl); }
    .admin-header h1 { margin: 0 0 var(--sp-md); font-size: var(--fs-xl); font-weight: 800; color: var(--ink); }
    .admin-tabs { display: flex; gap: 0; border-bottom: 1px solid var(--rule); }
    .admin-tabs button { background: none; border: none; padding: var(--sp-md) var(--sp-lg); font-size: var(--fs-base); font-weight: 700; color: var(--muted); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; transition: background-color 0.15s, color 0.15s, border-color 0.15s, opacity 0.15s; }
    .admin-tabs button:hover { color: var(--ink); }
    .admin-tabs button.active { color: var(--ink); border-bottom-color: var(--ink); }

    .filter-bar { display: flex; gap: var(--sp-sm); margin-bottom: var(--sp-md); }
    .filter-btn { padding: var(--sp-sm) var(--sp-md); border-radius: var(--r-round); border: 1px solid var(--rule); background: transparent; color: var(--muted); font-weight: 600; font-size: var(--fs-sm); cursor: pointer; transition: background-color 0.15s, color 0.15s, border-color 0.15s, opacity 0.15s; }
    .filter-btn.active { background: var(--ink); color: var(--paper); border-color: var(--ink); }

    .table-wrapper { background: var(--surface); border: 1px solid var(--rule); border-radius: var(--r-soft); overflow: hidden; }
    .admin-table { width: 100%; border-collapse: collapse; font-size: var(--fs-sm); }
    .admin-table th { text-align: left; padding: var(--sp-md); background: var(--hover); color: var(--muted); font-weight: 600; font-size: var(--fs-label); border-bottom: 1px solid var(--rule); }
    .admin-table td { padding: var(--sp-md); color: var(--ink); border-bottom: 1px solid var(--rule); }
    .admin-table tr:last-child td { border-bottom: none; }
    .reason-cell { max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .date-cell { white-space: nowrap; font-size: var(--fs-sm); color: var(--muted); }

    .btn-resolve { padding: var(--sp-xs) var(--sp-md); border-radius: var(--r-soft); border: 1px solid var(--rule); background: transparent; color: var(--ink); font-weight: 600; font-size: var(--fs-sm); cursor: pointer; transition: background-color 0.15s, color 0.15s, border-color 0.15s, opacity 0.15s; }
    .btn-resolve:hover:not(:disabled) { background: var(--ink); color: var(--paper); }
    .btn-resolve:disabled { opacity: 0.5; cursor: not-allowed; }
    .resolved-badge { font-size: var(--fs-sm); color: var(--muted); font-weight: 600; }

    .btn-action { padding: var(--sp-xs) var(--sp-md); border-radius: var(--r-soft); border: 1px solid var(--rule); background: transparent; color: var(--ink); font-weight: 600; font-size: var(--fs-sm); cursor: pointer; margin-right: var(--sp-sm); transition: background-color 0.15s, color 0.15s, border-color 0.15s, opacity 0.15s; }
    .btn-action:hover:not(:disabled) { background: var(--hover); }
    .btn-action:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-action.muted { background: var(--danger); color: var(--on-danger); border-color: var(--danger); }
    .btn-action.muted:hover { opacity: 0.9; }

    .role-tag { display: inline-block; padding: var(--sp-xs) var(--sp-sm); border-radius: var(--r-round); font-size: var(--fs-label); font-weight: 600; background: var(--hover); color: var(--muted); }
    .role-tag.admin { background: var(--ink); color: var(--paper); }

    .search-bar { display: flex; gap: var(--sp-sm); margin-bottom: var(--sp-md); }
    .search-input { flex: 1; padding: var(--sp-md); border: 1px solid var(--rule); border-radius: var(--r-soft); font-size: var(--fs-base); font-family: inherit; background: var(--surface); color: var(--ink); }
    .search-input:focus { border-color: var(--ink); }
    .btn-search { padding: var(--sp-md) var(--sp-lg); border-radius: var(--r-soft); border: none; background: var(--ink); color: var(--paper); font-weight: 700; cursor: pointer; }
    .btn-search:disabled { opacity: 0.5; cursor: not-allowed; }

    .btn-load-more { display: block; width: 100%; padding: var(--sp-md); background: none; border: none; color: var(--muted); font-weight: 600; cursor: pointer; border-top: 1px solid var(--rule); }
    .btn-load-more:hover { background: var(--hover); color: var(--ink); }

    .loading { text-align: center; padding: var(--sp-2xl); color: var(--muted); font-weight: 600; }
    .empty-state { text-align: center; padding: var(--sp-3xl); color: var(--muted); border: 1px dashed var(--rule); border-radius: var(--r-soft); margin-top: var(--sp-md); }

    @media (max-width: 767px) {
      .admin-table { font-size: var(--fs-sm); }
      .admin-table th, .admin-table td { padding: var(--sp-sm); }
      .reason-cell { max-width: 120px; }
    }
  `]
})
export class AdminPageComponent implements OnInit {
  activeTab: 'reports' | 'users' = 'reports';

  reportFilter = 'OPEN';
  reports: any[] = [];
  reportsLoading = false;
  reportsTotal = 0;
  reportsPage = 0;
  resolvingId: string | null = null;

  userQuery = '';
  users: any[] = [];
  usersLoading = false;
  usersTotal = 0;
  usersPage = 0;
  searched = false;
  mutingId: string | null = null;

  constructor(
    private adminService: AdminService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loadReports();
  }

  loadReports(): void {
    this.reportsLoading = true;
    this.reportsPage = 0;
    this.adminService.getReports(this.reportFilter, 0, 20).subscribe({
      next: (res) => {
        this.reports = res.content || [];
        this.reportsTotal = res.totalElements || 0;
        this.reportsLoading = false;
      },
      error: () => {
        this.reportsLoading = false;
        this.toastService.showError('Could not load reports.');
      }
    });
  }

  loadMoreReports(): void {
    this.reportsPage++;
    this.adminService.getReports(this.reportFilter, this.reportsPage, 20).subscribe({
      next: (res) => {
        this.reports = [...this.reports, ...(res.content || [])];
        this.reportsTotal = res.totalElements || 0;
      },
      error: () => this.toastService.showError('Could not load reports.')
    });
  }

  resolveReport(report: any): void {
    this.resolvingId = report.id;
    this.adminService.resolveReport(report.id).subscribe({
      next: () => {
        this.reports = this.reports.filter(r => r.id !== report.id);
        this.reportsTotal--;
        this.resolvingId = null;
        this.toastService.showSuccess('Report resolved.');
      },
      error: () => {
        this.resolvingId = null;
        this.toastService.showError('Could not resolve report.');
      }
    });
  }

  searchUsers(): void {
    if (!this.userQuery.trim()) return;
    this.searched = true;
    this.usersLoading = true;
    this.usersPage = 0;
    this.adminService.searchUsers(this.userQuery, 0, 20).subscribe({
      next: (res) => {
        this.users = (res.content || []).map((u: any) => ({ ...u, _muted: false }));
        this.usersTotal = res.totalElements || 0;
        this.usersLoading = false;
      },
      error: () => {
        this.usersLoading = false;
        this.toastService.showError('Could not run the search.');
      }
    });
  }

  loadMoreUsers(): void {
    this.usersPage++;
    this.adminService.searchUsers(this.userQuery, this.usersPage, 20).subscribe({
      next: (res) => {
        const newUsers = (res.content || []).map((u: any) => ({ ...u, _muted: false }));
        this.users = [...this.users, ...newUsers];
        this.usersTotal = res.totalElements || 0;
      },
      error: () => this.toastService.showError('Could not load more users.')
    });
  }

  toggleMuteUser(user: any): void {
    this.mutingId = user.id;
    const obs = user._muted
      ? this.adminService.unmuteUser(user.id)
      : this.adminService.muteUser(user.id);
    obs.subscribe({
      next: () => {
        user._muted = !user._muted;
        this.mutingId = null;
        this.toastService.showSuccess(user._muted ? 'User muted' : 'User unmuted');
      },
      error: () => {
        this.mutingId = null;
        this.toastService.showError('Could not update mute status.');
      }
    });
  }

  viewUserReports(user: any): void {
    this.userQuery = user.username;
    this.activeTab = 'reports';
    this.loadReports();
  }
}
