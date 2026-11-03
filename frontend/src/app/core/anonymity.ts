/**
 * What posting anonymously means, in one sentence (Q-L02, confirmed 2026-11-03).
 * True to the storage: readers never get the author (only `PostService` reads
 * `post_anonymous_map`), but the author is still recorded, so it must not promise that
 * nobody can know. It also states A-20. The composer and the landing page (W5-16) both use it.
 */
export const ANONYMITY_NOTE = 'Other members see “Anonymous”. Vayam still knows it’s you, and it can’t change after you post.';

/** The signed counterpart, shown when the switch is on "you". */
export const SIGNED_NOTE = 'Readers see your name. It can’t change after you post.';
