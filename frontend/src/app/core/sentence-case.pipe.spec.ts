import { sentenceCase, SentenceCasePipe } from './sentence-case.pipe';

describe('sentenceCase', () => {
  it('turns an uppercase enum into a sentence-case label', () => {
    expect(sentenceCase('GENERAL')).toBe('General');
    expect(sentenceCase('ADMIN')).toBe('Admin');
  });

  it('splits underscores into lowercase words', () => {
    expect(sentenceCase('COMMENT_REPLY')).toBe('Comment reply');
  });

  it('returns an empty string for missing values', () => {
    expect(sentenceCase(null)).toBe('');
    expect(sentenceCase(undefined)).toBe('');
    expect(sentenceCase('')).toBe('');
  });

  it('is exposed through the pipe', () => {
    expect(new SentenceCasePipe().transform('PROJECT')).toBe('Project');
  });
});
