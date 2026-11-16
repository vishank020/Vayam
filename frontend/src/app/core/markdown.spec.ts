import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
  it('makes a table focusable so a keyboard can scroll it', () => {
    const html = renderMarkdown('| a | b |\n|---|---|\n| 1 | 2 |');
    expect(html).toContain('<table tabindex="0">');
  });

  it('makes a code block focusable', () => {
    expect(renderMarkdown('```\nconst x = 1;\n```')).toContain('<pre tabindex="0"><code>');
  });

  it('renders ordinary text unchanged and treats a missing body as empty', () => {
    expect(renderMarkdown('Hello\nworld')).toBe('<p>Hello<br>world</p>\n');
    expect(renderMarkdown(null)).toBe('');
  });
});
