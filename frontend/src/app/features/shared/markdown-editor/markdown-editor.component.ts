import { Component, Input, Output, EventEmitter, ViewChild, ElementRef, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { renderMarkdown } from '../../../core/markdown';

@Component({
    selector: 'app-markdown-editor',
    imports: [FormsModule],
    template: `
    <div class="md-editor" [class.md-editor--composer]="composer" [class.md-editor--split]="split">
      <!-- Reachable by keyboard (R-30); in the composer on phones it rides above the keyboard. -->
      <div class="md-toolbar" role="toolbar" aria-label="Formatting">
        <button type="button" class="md-toolbar-btn" (click)="insertBold()" title="Bold (Ctrl+B)" aria-label="Bold"><span aria-hidden="true"><strong>B</strong></span></button>
        <button type="button" class="md-toolbar-btn" (click)="insertItalic()" title="Italic (Ctrl+I)" aria-label="Italic"><span aria-hidden="true"><em>I</em></span></button>
        <button type="button" class="md-toolbar-btn" (click)="insertLink()" title="Link" aria-label="Link">
          <!-- an SVG: the UI font has no glyph for the link emoji, which drew an empty box -->
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
        </button>
        <button type="button" class="md-toolbar-btn" (click)="insertCode()" title="Code" aria-label="Code"><span aria-hidden="true">&lt;/&gt;</span></button>
        <button type="button" class="md-toolbar-btn" (click)="insertQuote()" title="Quote" aria-label="Quote"><span aria-hidden="true">&#10077;</span></button>
        <button type="button" class="md-toolbar-btn" (click)="insertBulletList()" title="Bullet list" aria-label="Bullet list"><span aria-hidden="true">&bull;</span></button>
        <button type="button" class="md-toolbar-btn" (click)="insertNumberedList()" title="Numbered list" aria-label="Numbered list">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="10" y1="6" x2="21" y2="6"></line><line x1="10" y1="12" x2="21" y2="12"></line><line x1="10" y1="18" x2="21" y2="18"></line><path d="M4 6h1v4"></path><path d="M4 10h2"></path><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"></path></svg>
        </button>
        <div class="md-toolbar-spacer"></div>
        @if (!split) {
          <button type="button" class="md-tab-btn" [class.active]="activeTab === 'write'" [attr.aria-pressed]="activeTab === 'write'" (click)="activeTab = 'write'">Write</button>
          <button type="button" class="md-tab-btn" [class.active]="activeTab === 'preview'" [attr.aria-pressed]="activeTab === 'preview'" (click)="activeTab = 'preview'">Preview</button>
        }
      </div>

      <div class="md-panes">
        @if (split || activeTab === 'write') {
          <div class="md-body">
            <textarea
              #mdTextarea
              class="md-textarea"
              [attr.id]="inputId"
              [attr.aria-invalid]="invalid || null"
              [attr.aria-describedby]="describedBy"
              [value]="value"
              (input)="onInput($event)"
              (keydown)="onKeydown($event)"
              [placeholder]="placeholder"
              [rows]="rows"
            ></textarea>
          </div>
        }

        @if (split || activeTab === 'preview') {
          <div class="md-body md-preview" [attr.aria-label]="split ? 'Preview' : null">
            @if (hasText) {
              <div class="md-preview-content" [innerHTML]="previewHtml"></div>
            } @else {
              <div class="md-preview-empty">Nothing to preview</div>
            }
          </div>
        }
      </div>
    </div>
    `,
    styles: [`
    .md-editor {
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      overflow: hidden;
      background: var(--surface);
    }
    .md-toolbar {
      display: flex;
      align-items: center;
      gap: 2px;
      padding: var(--sp-xs) 6px;
      background: var(--hover);
      border-bottom: 1px solid var(--rule);
      flex-wrap: wrap;
    }
    @media (pointer: coarse) {
      .md-toolbar-btn { width: 44px; height: 44px; }
      .md-tab-btn { min-height: 44px; padding: var(--sp-sm) var(--sp-md); }
    }
    @media (max-width: 767px) {
      .md-toolbar { gap: 1px; padding: 2px var(--sp-xs); }
      .md-toolbar-btn { width: 36px; height: 36px; font-size: var(--fs-sm); }
      /* 16px stays: iOS zooms into a smaller field on focus (A-21) */
    }
    .md-toolbar-btn {
      width: 30px;
      height: 28px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: none;
      background: transparent;
      border-radius: var(--r-soft);
      cursor: pointer;
      font-size: var(--fs-sm);
      color: var(--muted);
    }
    .md-toolbar-btn:hover {
      background: var(--rule);
      color: var(--ink);
    }
    .md-toolbar-spacer {
      flex: 1;
    }
    .md-tab-btn {
      padding: 2px var(--sp-sm);
      border: none;
      background: transparent;
      border-radius: var(--r-soft);
      cursor: pointer;
      font-size: var(--fs-sm);
      color: var(--muted);
      font-weight: 500;
    }
    .md-tab-btn.active {
      background: var(--rule);
      color: var(--ink);
    }
    .md-tab-btn:hover:not(.active) {
      color: var(--ink);
    }
    .md-textarea {
      width: 100%;
      border: none;
      resize: vertical;
      padding: var(--sp-sm) var(--sp-md);
      font-size: var(--fs-base);
      font-family: inherit;
      line-height: 1.5;
      box-sizing: border-box;
      min-height: 80px;
      background: transparent;
      color: var(--ink);
    }
    .md-textarea::placeholder {
      color: var(--muted);
      opacity: 0.6;
    }
    .md-preview {
      padding: var(--sp-sm) var(--sp-md);
      min-height: 80px;
    }
    .md-preview-empty {
      color: var(--muted);
      font-style: italic;
      font-size: var(--fs-sm);
    }
    .md-preview-content {
      font-family: var(--font-read);
      font-size: var(--fs-lg);
      line-height: var(--lh-read);
      color: var(--ink);
    }

    /* Composer (W5-09): the body grows with the text instead of scrolling inside a box. */
    .md-editor--composer { overflow: visible; display: flex; flex-direction: column; }
    .md-editor--composer .md-textarea { resize: none; overflow: hidden; min-height: calc(var(--sp-xl) * 5); }
    @media (max-width: 767px) {
      /* One row under the text, held at the bottom of the screen: with
         interactive-widget=resizes-content that is just above the keyboard. */
      .md-editor--composer .md-toolbar {
        order: 2;
        position: sticky;
        bottom: 0;
        z-index: 2;
        flex-wrap: nowrap;
        overflow-x: auto;
        border-bottom: none;
        border-top: 1px solid var(--rule);
      }
      .md-editor--composer .md-panes { order: 1; }
    }
    /* At ≥1280 the preview sits beside the text rather than behind a tab. */
    .md-editor--split .md-panes { display: grid; grid-template-columns: 1fr 1fr; }
    .md-editor--split .md-preview { border-left: 1px solid var(--rule); }
  `]
})
export class MarkdownEditorComponent implements OnInit, OnChanges, OnDestroy {
  @Input() value = '';

  /** A parent may still bind null at runtime, so this stays null-safe. */
  get hasText(): boolean {
    return !!this.value?.trim();
  }
  @Input() placeholder = 'Write something...';
  @Input() rows = 4;
  /** Lets a page's <label for> name the field and focus it on an error. */
  @Input() inputId: string | null = null;
  @Input() invalid = false;
  @Input() describedBy: string | null = null;
  /** The post composer: auto-growing body, toolbar above the keyboard, preview beside at ≥1280. */
  @Input() composer = false;
  @Output() valueChange = new EventEmitter<string>();
  @Output() editorKeydown = new EventEmitter<KeyboardEvent>();

  @ViewChild('mdTextarea') textareaRef?: ElementRef<HTMLTextAreaElement>;

  activeTab: 'write' | 'preview' = 'write';
  /** Write and Preview side by side (composer at ≥1280). */
  split = false;
  private wide: MediaQueryList | null = null;
  private readonly onWide = () => { this.split = this.composer && !!this.wide?.matches; this.grow(); };

  ngOnInit(): void {
    if (this.composer && typeof window !== 'undefined' && window.matchMedia) {
      this.wide = window.matchMedia('(min-width: 1280px)');
      this.wide.addEventListener('change', this.onWide);
      this.onWide();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    // A loaded draft or post sets the value from outside; size the field to it.
    if (changes['value']) this.grow();
  }

  ngOnDestroy(): void {
    this.wide?.removeEventListener('change', this.onWide);
  }

  /** Composer only: the field is as tall as its text. */
  private grow(): void {
    if (!this.composer) return;
    requestAnimationFrame(() => {
      const ta = this.textarea;
      if (!ta) return;
      ta.style.height = 'auto';
      ta.style.height = ta.scrollHeight + 'px';
    });
  }

  get previewHtml(): string {
    return renderMarkdown(this.value || '');
  }

  onInput(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    this.value = textarea.value;
    this.valueChange.emit(this.value);
    this.grow();
  }

  onKeydown(event: KeyboardEvent): void {
    this.editorKeydown.emit(event);
    if (!event.ctrlKey && !event.metaKey) return;
    if (event.key === 'b') { event.preventDefault(); this.insertBold(); }
    if (event.key === 'i') { event.preventDefault(); this.insertItalic(); }
  }

  private get textarea(): HTMLTextAreaElement | null {
    return this.textareaRef?.nativeElement ?? null;
  }

  get cursorPos(): number {
    return this.textarea?.selectionStart ?? 0;
  }

  focus(): void {
    requestAnimationFrame(() => this.textarea?.focus());
  }

  insertAtCursorPos(text: string): void {
    const ta = this.textarea;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const newValue = this.value.substring(0, start) + text + this.value.substring(end);
    this.value = newValue;
    this.valueChange.emit(this.value);

    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + text.length;
      ta.setSelectionRange(pos, pos);
    });
  }

  private insertAtCursor(before: string, after: string, cursorOffset = 0): void {
    const ta = this.textarea;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = this.value.substring(start, end);
    const replacement = before + (selected || 'text') + after;
    const newValue = this.value.substring(0, start) + replacement + this.value.substring(end);
    this.value = newValue;
    this.valueChange.emit(this.value);

    requestAnimationFrame(() => {
      ta.focus();
      const pos = cursorOffset || (selected ? start + replacement.length : start + before.length);
      ta.setSelectionRange(pos, pos);
    });
  }

  insertBold(): void {
    this.insertAtCursor('**', '**');
  }

  insertItalic(): void {
    this.insertAtCursor('*', '*');
  }

  insertLink(): void {
    this.insertAtCursor('[', '](url)', 0);
  }

  insertCode(): void {
    this.insertAtCursor('`', '`');
  }

  insertLinePrefix(prefix: string): void {
    const ta = this.textarea;
    if (!ta) return;
    const start = ta.selectionStart;
    const value = this.value;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const before = value.substring(0, lineStart);
    const after = value.substring(lineStart);
    const newValue = before + prefix + after;
    this.value = newValue;
    this.valueChange.emit(this.value);

    requestAnimationFrame(() => {
      ta.focus();
      const pos = lineStart + prefix.length;
      ta.setSelectionRange(pos, pos);
    });
  }

  insertQuote(): void {
    this.insertLinePrefix('> ');
  }

  insertBulletList(): void {
    this.insertLinePrefix('- ');
  }

  insertNumberedList(): void {
    this.insertLinePrefix('1. ');
  }
}
