import { timeAgo } from './time-ago';

/**
 * The exact boundaries matter: feed timestamps are the only time formatting in
 * the app (no Angular `Date` pipe, per AGENTS.md), so an off-by-one at a
 * boundary changes what every user sees.
 */
describe('timeAgo', () => {
  const NOW = new Date('2026-10-27T12:00:00.000Z');

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(NOW);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  function ago(seconds: number): string {
    return new Date(NOW.getTime() - seconds * 1000).toISOString();
  }

  it('says "just now" for the last ten seconds', () => {
    expect(timeAgo(ago(0))).toBe('just now');
    expect(timeAgo(ago(9))).toBe('just now');
  });

  it('counts seconds from ten to fifty-nine', () => {
    expect(timeAgo(ago(10))).toBe('10s ago');
    expect(timeAgo(ago(59))).toBe('59s ago');
  });

  it('switches to minutes at sixty seconds', () => {
    expect(timeAgo(ago(60))).toBe('1m ago');
    expect(timeAgo(ago(59 * 60 + 59))).toBe('59m ago');
  });

  it('switches to hours at sixty minutes', () => {
    expect(timeAgo(ago(60 * 60))).toBe('1h ago');
    expect(timeAgo(ago(23 * 60 * 60 + 59 * 60))).toBe('23h ago');
  });

  it('switches to days at twenty-four hours', () => {
    expect(timeAgo(ago(24 * 60 * 60))).toBe('1d ago');
    expect(timeAgo(ago(7 * 24 * 60 * 60 - 1))).toBe('6d ago');
  });

  it('switches to weeks at seven days', () => {
    expect(timeAgo(ago(7 * 24 * 60 * 60))).toBe('1w ago');
    expect(timeAgo(ago(34 * 24 * 60 * 60))).toBe('4w ago');
  });

  it('switches to months at five weeks', () => {
    expect(timeAgo(ago(35 * 24 * 60 * 60))).toBe('1mo ago');
    expect(timeAgo(ago(330 * 24 * 60 * 60))).toBe('11mo ago');
  });

  it('switches to years at twelve months', () => {
    expect(timeAgo(ago(365 * 24 * 60 * 60))).toBe('1y ago');
    expect(timeAgo(ago(730 * 24 * 60 * 60))).toBe('2y ago');
  });

  it('treats a future timestamp as just now instead of a negative count', () => {
    expect(timeAgo(ago(-5))).toBe('just now');
  });
});
