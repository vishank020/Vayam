import { Component } from '@angular/core';

import { ToastService, Toast } from '../../core/toast.service';

@Component({
    selector: 'app-toast-container',
    imports: [],
    template: `
    @if (toastService.toasts.length > 0) {
      <div class="toast-container">
        @for (toast of toastService.toasts; track toast) {
          <div class="toast" [class.toast--success]="toast.type === 'success'" [class.toast--error]="toast.type === 'error'" [class.toast--undo]="toast.type === 'undo'">
            <span class="toast-message">{{ toast.message }}</span>
            @if (toast.hasUndo) {
              <button class="btn-undo" (click)="undo(toast)">Undo</button>
            }
            @if (!toast.hasUndo) {
              <button class="btn-close" (click)="toastService.remove(toast.id)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"></path></svg>
              </button>
            }
          </div>
        }
      </div>
    }
    `,
    styles: [`
    .toast-container {
      position: fixed;
      bottom: 2rem;
      left: 50%;
      transform: translateX(-50%);
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: var(--sp-md);
      pointer-events: none;
    }

    .toast {
      background-color: var(--ink);
      color: var(--paper);
      padding: var(--sp-md);
      border-radius: var(--r-soft);
      display: flex;
      align-items: center;
      gap: var(--sp-md);
      box-shadow: var(--shadow-overlay);
      pointer-events: auto;
      font-weight: 500;
      font-size: var(--fs-base);
      animation: slideUp 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
    }

    @keyframes slideUp {
      0% { opacity: 0; transform: translateY(20px) scale(0.9); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }

    .toast-message { flex-grow: 1; }

    .btn-undo {
      background: transparent;
      color: var(--signal);
      border: none;
      font-weight: 600;
      font-size: var(--fs-label);
      cursor: pointer;
      padding: 0 var(--sp-sm);
      transition: opacity 0.2s;
    }
    .btn-undo:hover { opacity: 0.7; }

    .btn-close {
      background: transparent;
      border: none;
      color: var(--paper);
      opacity: 0.7;
      cursor: pointer;
      padding: 0;
      display: flex;
      align-items: center;
      transition: opacity 0.2s;
    }
    .btn-close:hover { opacity: 1; }

    .toast--success { border-left: 4px solid var(--success); }
    .toast--error { border-left: 4px solid var(--danger); }
    .toast--undo { border-left: 4px solid var(--signal); }
  `]
})
export class ToastContainerComponent {
  constructor(public toastService: ToastService) {}

  undo(toast: Toast): void {
    this.toastService.undo(toast.id);
  }
}
