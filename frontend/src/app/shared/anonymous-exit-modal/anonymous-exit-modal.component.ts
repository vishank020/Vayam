import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { OverlayDirective } from '../directives/overlay.directive';
import { AnonymousBrowsingService } from '../../core/anonymous-browsing.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-anonymous-exit-modal',
  standalone: true,
  imports: [CommonModule, OverlayDirective],
  template: `
    <div class="modal-overlay" *ngIf="isOpen" appOverlay (appOverlayClose)="close()" (click)="close()">
      <div class="modal-content" role="dialog" aria-modal="true" aria-labelledby="anon-exit-title" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <h3 id="anon-exit-title">Action unavailable</h3>
          <button class="close-btn" (click)="close()" aria-label="Close">&times;</button>
        </div>
        <div class="modal-body">
          <p>This action requires your normal account identity.</p>
          <p class="text-muted">You are currently browsing anonymously.</p>
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" (click)="close()">Cancel</button>
          <button class="btn-primary" (click)="disableAnonymousMode()">Turn off anonymous browsing</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: var(--scrim);
      backdrop-filter: blur(2px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999;
    }
    .modal-content {
      background: var(--paper);
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      width: 90%;
      max-width: 400px;
      box-shadow: var(--shadow-overlay);
      animation: modalSlideIn 0.2s ease-out;
    }
    @keyframes modalSlideIn {
      from { transform: translateY(20px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
    .modal-header {
      padding: var(--sp-lg);
      border-bottom: 1px solid var(--rule);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-header h3 {
      margin: 0;
      font-size: var(--fs-lg);
      color: var(--ink);
    }
    .close-btn {
      background: transparent;
      border: none;
      font-size: var(--fs-xl);
      line-height: 1;
      color: var(--muted);
      cursor: pointer;
    }
    .close-btn:hover {
      color: var(--ink);
    }
    .modal-body {
      padding: var(--sp-lg);
      color: var(--ink);
    }
    .modal-body p {
      margin: 0 0 var(--sp-sm);
      font-size: var(--fs-base);
    }
    .text-muted {
      color: var(--muted);
      font-size: var(--fs-sm) !important;
    }
    .modal-footer {
      padding: var(--sp-md) var(--sp-lg);
      border-top: 1px solid var(--rule);
      display: flex;
      justify-content: flex-end;
      gap: var(--sp-md);
      background: var(--hover);
      border-bottom-left-radius: 12px;
      border-bottom-right-radius: 12px;
    }
    .btn-secondary {
      background: transparent;
      border: 1px solid var(--rule);
      color: var(--ink);
      padding: var(--sp-sm) var(--sp-md);
      border-radius: var(--r-soft);
      font-weight: 600;
      cursor: pointer;
    }
    .btn-secondary:hover {
      background: var(--paper);
    }
    .btn-primary {
      background: var(--ink);
      color: var(--paper);
      border: none;
      padding: var(--sp-sm) var(--sp-md);
      border-radius: var(--r-soft);
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary:hover {
      opacity: 0.8;
    }
  `]
})
export class AnonymousExitModalComponent implements OnInit, OnDestroy {
  isOpen = false;
  private sub?: Subscription;

  constructor(private anonymousBrowsingService: AnonymousBrowsingService) {}

  ngOnInit(): void {
    this.sub = this.anonymousBrowsingService.exitPrompt$.subscribe(() => {
      this.isOpen = true;
    });
  }

  ngOnDestroy(): void {
    if (this.sub) this.sub.unsubscribe();
  }

  close(): void {
    this.isOpen = false;
  }

  disableAnonymousMode(): void {
    this.anonymousBrowsingService.setAnonymousMode(false);
    this.isOpen = false;
  }
}
