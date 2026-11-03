import { Directive, EventEmitter, HostListener, OnDestroy, OnInit, Output } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Put on the root element of an overlay that is shown with *ngIf (W5-13, R-11). While
 * it is in the DOM it owns one history entry, so the browser back gesture closes it
 * instead of leaving the page; Escape closes it too, and the page behind stops scrolling.
 * The host closes it on `(appOverlayClose)` by removing it, as it already does for its
 * own close button. With overlays stacked, only the topmost one answers.
 *
 * When it goes away, the entry is taken back off with `history.back()`, unless a choice
 * in the overlay led somewhere (the router is navigating or the URL changed), so that
 * navigation is not undone.
 */
@Directive({
  selector: '[appOverlay]',
  standalone: true,
})
export class OverlayDirective implements OnInit, OnDestroy {
  @Output() appOverlayClose = new EventEmitter<void>();

  private entry = false;
  private static readonly MARKER = 'vayam-overlay';
  private static stack: OverlayDirective[] = [];
  /** popstate events caused by our own history.back(), not by the user. */
  private static ownBacks = 0;

  constructor(private router: Router) {}

  ngOnInit(): void {
    if (!OverlayDirective.listening) {
      window.addEventListener('popstate', () => OverlayDirective.onPopState());
      OverlayDirective.listening = true;
    }
    try {
      history.pushState({ ...(history.state ?? {}), [OverlayDirective.MARKER]: true }, '');
      this.entry = true;
    } catch { /* history unavailable: Escape and the overlay's own controls still close it */ }
    OverlayDirective.stack.push(this);
    document.body.style.overflow = 'hidden';
  }

  ngOnDestroy(): void {
    if (this.entry) {
      this.entry = false;
      // Decide one task later: a choice in the overlay may be about to navigate, and going
      // back then would undo it. In that case the entry stays as a same-page step.
      const urlAtClose = this.router.url;
      setTimeout(() => {
        if (this.router.getCurrentNavigation() || this.router.url !== urlAtClose) return;
        OverlayDirective.ownBacks++;
        history.back();
      });
    }
    OverlayDirective.stack = OverlayDirective.stack.filter(o => o !== this);
    if (OverlayDirective.stack.length === 0) document.body.style.overflow = '';
  }

  private get isTop(): boolean {
    return OverlayDirective.stack[OverlayDirective.stack.length - 1] === this;
  }

  /** One listener for all overlays, so our own back() is always counted off, even with none left open. */
  private static listening = false;
  private static onPopState(): void {
    if (OverlayDirective.ownBacks > 0) {
      OverlayDirective.ownBacks--;
      return;
    }
    // The back gesture removed the top overlay's entry: close it, without going back again.
    const top = OverlayDirective.stack[OverlayDirective.stack.length - 1];
    if (!top?.entry) return;
    top.entry = false;
    top.appOverlayClose.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isTop) this.appOverlayClose.emit();
  }
}
