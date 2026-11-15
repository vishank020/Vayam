import { Component, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { OverlayDirective } from '../../../shared/directives/overlay.directive';

@Component({
    selector: 'app-gif-picker',
    imports: [FormsModule, OverlayDirective],
    template: `
    @if (visible) {
      <div class="gif-picker-overlay" appOverlay (appOverlayClose)="close()">
        <div class="backdrop" (click)="close()"></div>
        <div class="gif-picker" role="dialog" aria-label="Choose a GIF">
          <div class="picker-header">
            <input type="text" [(ngModel)]="searchTerm" (keyup.enter)="search()" placeholder="Search Giphy..." aria-label="Search GIFs" />
            <button (click)="search()">Search</button>
          </div>
          @if (gifs.length > 0) {
            <div class="gif-grid">
              @for (gif of gifs; track gif) {
                <img [src]="gif.images.fixed_height.url" (click)="selectGif(gif)" alt="gif" />
              }
            </div>
          }
          @if (loading) {
            <div class="gif-grid-skeleton">
              @for (_ of [].constructor(4); track _) {
                <div class="skeleton skeleton-media gif-skeleton"></div>
              }
            </div>
          }
          @if (!loading && gifs.length === 0 && hasSearched) {
            <div class="empty">No GIFs found</div>
          }
        </div>
      </div>
    }
    `,
    styles: [`
    .gif-picker-overlay { position: relative; }
    .backdrop { position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 1000; }
    /* Never wider than the screen: in an indented reply it used to start off the left edge (R-20). */
    .gif-picker { position: absolute; bottom: 100%; right: 0; width: min(320px, calc(100vw - 2 * var(--sp-md))); background: var(--paper); border: 1px solid var(--rule); border-radius: var(--r-soft); z-index: 1001; padding: var(--sp-md); box-shadow: var(--shadow-overlay); margin-bottom: var(--sp-sm); box-sizing: border-box; }
    .picker-header { display: flex; gap: var(--sp-sm); margin-bottom: var(--sp-md); }
    .picker-header input { flex: 1; min-width: 0; padding: var(--sp-sm); border: 1px solid var(--rule); border-radius: var(--r-soft); font-size: var(--fs-base); background: var(--surface); color: var(--ink); }
    .picker-header input:focus { border-color: var(--signal); }
    .picker-header button { padding: var(--sp-sm) var(--sp-md); background: var(--signal); color: var(--on-signal); border: none; border-radius: var(--r-soft); cursor: pointer; font-size: var(--fs-sm); font-weight: 500; }
    .gif-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-sm); max-height: 250px; overflow-y: auto; }
    .gif-grid img { width: 100%; height: 100px; object-fit: cover; border-radius: var(--r-soft); cursor: pointer; background: var(--hover); transition: opacity 0.1s ease; }
    .gif-grid img:hover { opacity: 0.8; }
    .loading, .empty { text-align: center; padding: var(--sp-md); color: var(--muted); font-size: var(--fs-sm); }
    .gif-grid-skeleton { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-sm); }
.gif-skeleton { height: 100px; margin-bottom: 0; }
    /* Phones: a bottom sheet above the tab bar, like the action sheet (W5-03). */
    @media (max-width: 767px) {
      .backdrop { background: var(--scrim); z-index: 1200; }
      .gif-picker {
        position: fixed; left: 0; right: 0; bottom: 0; width: auto; z-index: 1201; margin: 0;
        border-radius: var(--r-soft) var(--r-soft) 0 0; border-bottom: none;
        padding-bottom: calc(var(--sp-md) + var(--safe-bottom));
        max-height: 70dvh; overflow-y: auto;
      }
      .gif-grid { max-height: none; }
    }
  `]
})
export class GifPickerComponent implements OnChanges {
  @Input() visible = false;
  @Output() gifSelected = new EventEmitter<string>();
  @Output() closed = new EventEmitter<void>();

  searchTerm = '';
  gifs: any[] = [];
  loading = false;
  hasSearched = false;

  constructor(private http: HttpClient, private host: ElementRef<HTMLElement>) {}

  /** `autofocus` does nothing on an element added after load, so focus the search on open. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue) {
      setTimeout(() => this.host.nativeElement.querySelector<HTMLInputElement>('.picker-header input')?.focus());
    }
  }



  search(): void {
    if (!this.searchTerm.trim()) return;
    this.loading = true;
    this.hasSearched = true;
    const url = `${environment.apiUrl}/gifs/search?q=${encodeURIComponent(this.searchTerm)}`;
    this.http.get<any>(url).subscribe({
      next: (res) => {
        this.gifs = res.data || [];
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  selectGif(gif: any): void {
    this.gifSelected.emit(gif.images.fixed_height.url);
    this.close();
  }

  close(): void {
    this.visible = false;
    this.closed.emit();
  }
}
