import {
  Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * One menu surface for post and comment actions (W5-03, R-03, R-11).
 *
 * At ≥768px it is the anchored dropdown the menus always had. Below 768px it is a
 * bottom sheet: a scrim, drawn above the tab bar, a Cancel row, padding for the home
 * indicator, scroll lock, and it closes on Escape, the scrim, Cancel or the browser's
 * back gesture. Items are projected buttons or links; the first enabled one gets focus.
 *
 * The host owns `open`. The sheet emits `dismissed` when the user closes it without
 * choosing anything; when the host closes it after a choice, the sheet neutralises
 * its history entry instead of going back, so a navigating item is not undone.
 */
@Component({
  selector: 'app-action-sheet',
  standalone: true,
  imports: [CommonModule],
  template: `
    <ng-container *ngIf="open">
      <div class="sheet-scrim" (click)="dismiss()" aria-hidden="true"></div>
      <div #panel class="sheet" role="menu" [attr.aria-label]="label" (click)="$event.stopPropagation()">
        <ng-content></ng-content>
        <button type="button" class="sheet-cancel" (click)="dismiss()">Cancel</button>
      </div>
    </ng-container>
  `,
  styles: [`
    :host { display: contents; }
    .sheet-scrim { display: none; }
    .sheet {
      position: absolute; top: 100%; right: 0; margin-top: var(--sp-sm);
      width: 240px; padding: var(--sp-sm) 0;
      display: flex; flex-direction: column; overflow: hidden;
      background: var(--surface); border: 1px solid var(--rule); border-radius: var(--r-soft);
      box-shadow: var(--shadow-overlay); z-index: 1000;
    }
    .sheet-cancel { display: none; }

    @media (max-width: 767px) {
      .sheet-scrim { display: block; position: fixed; inset: 0; background: var(--scrim); z-index: 1200; }
      .sheet {
        position: fixed; top: auto; right: 0; bottom: 0; left: 0; margin: 0;
        width: auto; max-height: 85dvh; overflow-y: auto; overscroll-behavior: contain;
        padding: var(--sp-sm) 0 calc(var(--sp-sm) + var(--safe-bottom));
        border: none; border-top: 1px solid var(--rule);
        border-radius: var(--r-soft) var(--r-soft) var(--r-flat) var(--r-flat);
        z-index: 1201;
      }
      .sheet-cancel {
        display: flex; justify-content: center; width: 100%;
        margin-top: var(--sp-sm); padding: var(--sp-md) var(--sp-lg);
        background: transparent; border: none; border-top: 1px solid var(--rule);
        color: var(--ink); font-size: var(--fs-lg); font-weight: 600; cursor: pointer;
      }
      .sheet-cancel:hover { background: var(--hover); }
    }
  `],
})
export class ActionSheetComponent implements OnChanges, OnDestroy {
  @Input() open = false;
  @Input() label = 'Actions';
  /** The user closed the sheet without choosing an item. */
  @Output() dismissed = new EventEmitter<void>();
  @ViewChild('panel') panel?: ElementRef<HTMLElement>;

  private returnFocus: HTMLElement | null = null;
  private historyEntry = false;
  private readonly marker = 'vayam-sheet';

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || changes['open'].firstChange && !this.open) return;
    if (this.open) this.onOpen();
    else this.onClosedByHost();
  }

  ngOnDestroy(): void {
    if (this.open) this.onClosedByHost();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) this.dismiss();
  }

  @HostListener('window:popstate')
  onPopState(): void {
    // The back gesture removed our entry: close without touching history again.
    if (this.open && this.historyEntry) {
      this.historyEntry = false;
      this.dismiss();
    }
  }

  dismiss(): void {
    if (!this.open) return;
    if (this.historyEntry) {
      this.historyEntry = false;
      history.back();
    }
    this.release();
    this.dismissed.emit();
  }

  private onOpen(): void {
    this.returnFocus = document.activeElement as HTMLElement | null;
    if (this.isPhone()) {
      try {
        history.pushState({ ...(history.state ?? {}), [this.marker]: true }, '');
        this.historyEntry = true;
      } catch { /* history unavailable: Escape, scrim and Cancel still close */ }
      document.body.style.overflow = 'hidden';
    }
    setTimeout(() => this.panel?.nativeElement.querySelector<HTMLElement>('button:not([disabled]), a[href]')?.focus());
  }

  private onClosedByHost(): void {
    if (this.historyEntry) {
      // An item was chosen; it may be navigating, so do not go back. Strip the marker.
      this.historyEntry = false;
      try {
        const { [this.marker]: _, ...rest } = history.state ?? {};
        history.replaceState(rest, '');
      } catch { /* ignore */ }
    }
    this.release(false);
  }

  private release(restoreFocus = true): void {
    document.body.style.overflow = '';
    if (restoreFocus) this.returnFocus?.focus?.();
    this.returnFocus = null;
  }

  private isPhone(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches;
  }
}
