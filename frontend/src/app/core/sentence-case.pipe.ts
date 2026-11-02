import { Pipe, PipeTransform } from '@angular/core';

/**
 * Renders backend enum values (`GENERAL`, `ADMIN`, `COMMENT_REPLY`) as sentence-case
 * labels (`General`, `Admin`, `Comment reply`). Labels are never uppercased in CSS
 * (PLAN §7.4), so the data has to arrive readable.
 */
export function sentenceCase(value: string | null | undefined): string {
  if (!value) return '';
  const words = value.replace(/_/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

@Pipe({ name: 'sentenceCase', standalone: true })
export class SentenceCasePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return sentenceCase(value);
  }
}
