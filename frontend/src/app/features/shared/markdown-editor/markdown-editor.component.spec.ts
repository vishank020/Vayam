import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MarkdownEditorComponent } from './markdown-editor.component';

/** W5-09 (R-30): the formatting row is reachable and labelled; the composer body grows. */
describe('MarkdownEditorComponent', () => {
  let fixture: ComponentFixture<MarkdownEditorComponent>;

  function render(composer: boolean): HTMLElement {
    TestBed.configureTestingModule({ imports: [MarkdownEditorComponent] });
    fixture = TestBed.createComponent(MarkdownEditorComponent);
    fixture.componentInstance.composer = composer;
    fixture.componentInstance.inputId = 'content';
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('puts every formatting button and tab in the tab order, each with a name', () => {
    const el = render(false);
    const toolbar = el.querySelector('[role="toolbar"]')!;
    expect(toolbar.getAttribute('aria-label')).toBe('Formatting');
    const buttons = Array.from(el.querySelectorAll('button'));
    expect(buttons.length).toBe(9);
    expect(buttons.filter(b => b.getAttribute('tabindex') === '-1').length).toBe(0);
    expect(buttons.slice(0, 7).map(b => b.getAttribute('aria-label')))
      .toEqual(['Bold', 'Italic', 'Link', 'Code', 'Quote', 'Bullet list', 'Numbered list']);
    expect(el.querySelector('button[aria-label="Link"] svg')).not.toBeNull();
    expect(el.querySelector('#content')).not.toBeNull();
  });

  it('grows the composer body with its text instead of scrolling it', async () => {
    const el = render(true);
    document.body.appendChild(el);
    const ta = el.querySelector<HTMLTextAreaElement>('textarea')!;
    const before = ta.offsetHeight;
    ta.value = Array.from({ length: 40 }, (_, i) => 'line ' + i).join('\n');
    ta.dispatchEvent(new Event('input'));
    await new Promise(r => requestAnimationFrame(() => r(null)));
    expect(ta.offsetHeight).toBeGreaterThan(before);
    expect(ta.scrollHeight - ta.clientHeight).toBeLessThanOrEqual(1);
    el.remove();
  });
});
