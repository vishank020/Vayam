import { marked } from 'marked';

/**
 * Markdown to HTML for post, question, answer and comment bodies. Tables and code
 * blocks scroll sideways when they are wider than the column (W5-02), so each gets
 * tabindex="0": a keyboard user can focus it and scroll it with the arrow keys
 * (WCAG 2.1.1, axe `scrollable-region-focusable`, H-02). Angular's sanitizer keeps
 * the attribute.
 */
export function renderMarkdown(markdown: string | null | undefined): string {
  return (marked.parse(markdown || '', { breaks: true, async: false }) as string)
    .replace(/<(table|pre)>/g, '<$1 tabindex="0">');
}
