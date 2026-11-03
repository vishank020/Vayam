import { marked } from 'marked';

const BLOCK_END = /<\/(p|h[1-6]|li|tr|td|th|pre|blockquote|div|ul|ol|table)>|<br\s*\/?>|<hr\s*\/?>/gi;

/**
 * A post body as one line of plain text for a card preview (W5-06, R-19): Markdown is
 * rendered, a space put before each block's end tag (removing the tag
 * would let the parser reorder table text), the tags dropped, so a cut can never land
 * inside a table or a code fence and headings do not show at heading size.
 */
export function plainPreview(markdown: string | null | undefined, max = 280): string {
  if (!markdown) return '';
  const html = (marked.parse(markdown, { breaks: true, async: false }) as string).replace(BLOCK_END, ' $&');
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const text = (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  return text.length > max ? text.slice(0, max).trimEnd() + '…' : text;
}
