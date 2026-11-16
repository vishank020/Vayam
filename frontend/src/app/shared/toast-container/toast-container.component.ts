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
              <button type="button" class="btn-undo" (click)="undo(toast)">Undo</button>
            }
            @if (!toast.hasUndo) {
              <button type="button" class="btn-close" (click)="toastService.remove(toast.id)" aria-label="Dismiss notification">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"></path></svg>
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

    /* --signal on the ink toast measured 2.63 (light) and 2.42 (dark); the toast's own
       --paper is 16.01, and the underline marks it as the action (H-02). Hover thickens
       the underline instead of fading the text. */
    .btn-undo {
      background: transparent;
      color: var(--paper);
      border: none;
      font-weight: 600;
      font-size: var(--fs-label);
      cursor: pointer;
      padding: 0 var(--sp-sm);
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    .btn-undo:hover { text-decoration-thickness: 2px; }

    .btn-close {
      background: transparent;
      border: none;
      color: var(--paper);
      opacity: 0.7;
      cursor: pointer;
      padding: 0;
      /* A 24px target around the 14px icon (WCAG 2.5.8, H-02). */
      min-width: var(--sp-lg);
      min-height: var(--sp-lg);
      justify-content: center;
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
