import { Component, OnInit } from '@angular/core';

import { RouterLink } from '@angular/router';
import { PostService, FeedPostResponse } from '../../../../core/post.service';
import { ANONYMITY_NOTE, SIGNED_NOTE } from '../../../../core/anonymity';
import { plainPreview } from '../../../../core/plain-preview';
import { timeAgo } from '../../../../core/time-ago';
import { APP_VERSION } from '../../../../core/version';

type Mode = 'signed' | 'anon';

interface RecentPost {
  id: string;
  title: string;
  preview: string;
  anonymous: boolean;
  who: string;
  initials: string;
  avatarUrl: string | null;
  where: string | null;
  when: string;
}

/**
 * The landing page at `/` (W4-03, rebuilt in W5-16 to `docs/analysis/L_landing.md` §4).
 * It sits in front of the app, so it has no app navigation (A-22); only guests see it,
 * because members are sent to `/feed` (Q-L01). Every block uses the same two columns:
 * the writing on the left and its byline in the margin, the way the product reads.
 */
@Component({
    selector: 'app-home-page',
    imports: [RouterLink],
    template: `
    <div class="page">
      <section class="hero" aria-labelledby="home-title">
        <h1 id="home-title" class="title">Vayam means we.</h1>
        <p class="lede">
          Students and developers write here: posts, questions and notes on what they are building.
          You decide whose name goes beside it.
        </p>

        <figure class="specimen spread" aria-label="How a post is signed">
          <blockquote class="specimen-text">
            I rewrote the whole parser twice before it made sense to me. Here is what finally worked.
          </blockquote>
          <figcaption class="margin">
            <div class="byline" [class.byline--anon]="mode === 'anon'">
              <span class="mark" aria-hidden="true">{{ mode === 'anon' ? '?' : 'A' }}</span>
              <span class="who">{{ mode === 'anon' ? 'Anonymous' : 'Your name' }}</span>
            </div>
            <p class="note" aria-live="polite">{{ mode === 'anon' ? anonymityNote : signedNote }}</p>
            <div class="switch" role="group" aria-label="Post as">
              <button type="button" [attr.aria-pressed]="mode === 'signed'" (click)="mode = 'signed'">Signed</button>
              <button type="button" [attr.aria-pressed]="mode === 'anon'" (click)="mode = 'anon'">Anonymous</button>
            </div>
          </figcaption>
        </figure>

        <div class="actions">
          <a routerLink="/register" [queryParams]="{ redirectUrl: '/feed' }" class="btn-join">Join Vayam</a>
          <a routerLink="/feed" class="text-link">Read the feed first</a>
        </div>
      </section>

      <!-- Real posts or nothing: on error or an empty page the section is not shown (L-06). -->
      @if (loading || recent.length) {
        <section class="section recent" aria-labelledby="recent-title"
          [attr.aria-busy]="loading">
          <h2 id="recent-title" class="section-head">Recently written</h2>
          @if (loading) {
            @for (i of [0, 1, 2]; track i) {
              <div class="entry spread" aria-hidden="true">
                <div><div class="skeleton skeleton-text-lg"></div><div class="skeleton skeleton-text"></div></div>
                <div class="margin"><div class="skeleton skeleton-text-sm"></div></div>
              </div>
            }
          }
          @for (post of recent; track post) {
            <article class="entry spread">
              <div>
                <h3 class="entry-title"><a [routerLink]="['/posts', post.id]">{{ post.title }}</a></h3>
                @if (post.preview) {
                  <p class="entry-preview">{{ post.preview }}</p>
                }
              </div>
              <div class="margin entry-meta">
                <div class="byline" [class.byline--anon]="post.anonymous">
                  @if (post.avatarUrl) {
                    <img [src]="post.avatarUrl" class="mark" alt="" />
                  } @else {
                    <span class="mark" aria-hidden="true">{{ post.initials }}</span>
                  }
                  <span class="who">{{ post.who }}</span>
                </div>
                @if (post.where) {
                  <span class="where">{{ post.where }}</span>
                }
                <span class="when">{{ post.when }}</span>
              </div>
            </article>
          }
        </section>
      }

      <section class="section" aria-labelledby="places-title">
        <h2 id="places-title" class="section-head">Where to start</h2>
        <ul class="places">
          <li class="spread"><a routerLink="/feed">Feed</a><span class="margin">Everything posted across Vayam, newest first.</span></li>
          <li class="spread"><a routerLink="/questions">Questions</a><span class="margin">Ask something specific. Answers are voted on.</span></li>
          <li class="spread"><a routerLink="/communities">Communities</a><span class="margin">Groups for a college, a subject or a stack.</span></li>
        </ul>
      </section>
    </div>

    <footer class="foot">
      <div class="page spread">
        <span>Vayam is Sanskrit for “we”.</span>
        <nav class="margin foot-links" aria-label="Legal">
          <a routerLink="/privacy-policy">Privacy policy</a>
          <a routerLink="/terms-and-conditions">Terms and conditions</a>
          <span>{{ version }}</span>
        </nav>
      </div>
    </footer>
    `,
    styles: [`
    :host {
      display: block;
      /* The byline column (L_landing §4.2); a local layout width, like the search and menu widths. */
      --margin-col: 15rem;
    }

    /* One axis for the whole page, centred on the window (L-02). */
    .page {
      max-width: var(--container-wide);
      margin: 0 auto;
      padding: 0 var(--sp-lg);
    }
    .spread {
      display: grid;
      grid-template-columns: minmax(0, 1fr) var(--margin-col);
      column-gap: var(--sp-3xl);
    }
    .margin { border-left: 1px solid var(--rule); padding-left: var(--sp-lg); min-width: 0; }

    .hero { padding: var(--sp-3xl) 0 0; }
    /* Scale is the page's one bold moment (A-15): 40px on phones up to 96px, all ink (L-08). */
    .title {
      font-family: var(--font-read);
      font-weight: 500;
      font-size: clamp(var(--fs-3xl), 9vw, calc(var(--fs-3xl) * 2.4));
      line-height: 0.95;
      letter-spacing: -0.02em;
      color: var(--ink);
      margin: 0 0 var(--sp-xl);
    }
    .lede {
      font-family: var(--font-read);
      font-size: var(--fs-xl);
      line-height: 1.45;
      color: var(--ink);
      max-width: var(--measure);
      margin: 0 0 var(--sp-2xl);
    }

    .specimen {
      margin: 0;
      padding: var(--sp-xl) 0;
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
      align-items: start;
    }
    .specimen-text {
      font-family: var(--font-read);
      font-size: var(--fs-2xl);
      line-height: 1.3;
      color: var(--ink);
      margin: 0;
    }
    .byline {
      display: flex;
      align-items: center;
      gap: var(--sp-sm);
      font-size: var(--fs-sm);
      font-weight: 600;
      color: var(--ink);
      margin: 0 0 var(--sp-sm);
      min-width: 0;
    }
    .who { overflow-wrap: anywhere; }
    .mark {
      flex: none;
      width: 28px;
      height: 28px;
      border-radius: var(--r-round);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      object-fit: cover;
      font-size: var(--fs-xs);
      background: var(--ink);
      color: var(--paper);
    }
    .byline--anon .mark { background: var(--rule); color: var(--muted); }
    .byline--anon .who { color: var(--muted); }
    /* Reserves the longer sentence's height so the switch does not move when it changes. */
    .note { font-size: var(--fs-sm); line-height: 1.5; color: var(--muted); margin: 0 0 var(--sp-md); min-height: 4.5em; }

    .switch {
      display: inline-flex;
      border: 1px solid var(--rule);
      border-radius: var(--r-soft);
      padding: 2px;
      background: var(--surface);
    }
    .switch button {
      font: inherit;
      font-size: var(--fs-label);
      font-weight: 600;
      border: 0;
      background: transparent;
      color: var(--muted);
      padding: var(--sp-sm) var(--sp-md);
      border-radius: var(--r-soft);
      cursor: pointer;
    }
    .switch button[aria-pressed="true"] { background: var(--ink); color: var(--paper); }

    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sp-md) var(--sp-lg);
      padding: var(--sp-2xl) 0 var(--sp-3xl);
    }
    .btn-join {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: var(--sp-sm) var(--sp-lg);
      border-radius: var(--r-soft);
      background: var(--signal);
      color: var(--on-signal);
      font-size: var(--fs-base);
      font-weight: 600;
      text-decoration: none;
      transition: background-color 0.15s;
    }
    .btn-join:hover { background: var(--signal-strong); color: var(--on-signal); text-decoration: none; }
    .text-link {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      color: var(--ink);
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 4px;
    }

    .section { padding: var(--sp-2xl) 0; border-top: 1px solid var(--ink); }
    .section-head {
      font-family: var(--font-read);
      font-weight: 500;
      font-size: var(--fs-xl);
      color: var(--ink);
      margin: 0 0 var(--sp-lg);
    }

    .entry { padding: var(--sp-lg) 0; border-top: 1px solid var(--rule); }
    .entry:first-of-type { border-top: 0; padding-top: 0; }
    .entry-title {
      font-family: var(--font-read);
      font-weight: 500;
      font-size: var(--fs-xl);
      line-height: 1.25;
      margin: 0 0 var(--sp-xs);
      overflow-wrap: anywhere;
    }
    .entry-title a { color: var(--ink); text-decoration: none; }
    .entry-title a:hover { text-decoration: underline; text-underline-offset: 3px; }
    .entry-preview {
      font-family: var(--font-read);
      font-size: var(--fs-lg);
      line-height: var(--lh-read);
      color: var(--muted);
      max-width: var(--measure);
      margin: 0;
      overflow-wrap: anywhere;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .entry-meta { font-size: var(--fs-sm); line-height: 1.5; color: var(--muted); }
    .where { display: block; overflow-wrap: anywhere; }

    .places { list-style: none; margin: 0; padding: 0; }
    .places li { padding: var(--sp-lg) 0; border-top: 1px solid var(--rule); }
    .places li:first-child { border-top: 0; padding-top: 0; }
    .places a {
      font-family: var(--font-read);
      font-size: var(--fs-2xl);
      font-weight: 500;
      color: var(--ink);
      text-decoration: none;
      justify-self: start;
    }
    .places a:hover { text-decoration: underline; text-underline-offset: 4px; }
    .places .margin { font-size: var(--fs-base); line-height: 1.5; color: var(--muted); align-self: center; }

    .foot {
      border-top: 1px solid var(--rule);
      padding: var(--sp-xl) 0 calc(var(--sp-xl) + var(--safe-bottom));
      font-size: var(--fs-sm);
      color: var(--muted);
    }
    .foot .spread { align-items: center; }
    .foot-links { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-sm) var(--sp-lg); }
    .foot-links a { color: var(--muted); text-decoration: none; }
    .foot-links a:hover { color: var(--ink); text-decoration: underline; }

    /* Tablet and phone: the margin column becomes a byline row (L_landing §4.2). */
    @media (max-width: 1023px) {
      .spread { grid-template-columns: minmax(0, 1fr); row-gap: var(--sp-md); }
      .margin { border-left: 0; padding-left: 0; }
      .specimen .margin { border-top: 1px dashed var(--rule); padding-top: var(--sp-md); }
      /* On a phone the byline reads above the title. */
      .entry-meta { order: -1; display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--sp-sm); }
      .entry-meta .byline { margin: 0; }
      .where { display: inline; }
      .where::before { content: "in "; }
    }
    @media (max-width: 767px) {
      .page { padding: 0 var(--sp-md); }
      .hero { padding-top: var(--sp-2xl); }
      .lede { font-size: var(--fs-lg); }
      .specimen-text { font-size: var(--fs-xl); }
      .note { min-height: 3em; }
      .switch { display: flex; }
      .switch button { flex: 1; min-height: 44px; }
      .actions { flex-direction: column; align-items: stretch; padding: var(--sp-xl) 0 var(--sp-2xl); }
      .places a { font-size: var(--fs-xl); }
    }
  `]
})
export class HomePageComponent implements OnInit {
  mode: Mode = 'signed';
  loading = true;
  recent: RecentPost[] = [];

  readonly anonymityNote = ANONYMITY_NOTE;
  readonly signedNote = SIGNED_NOTE;
  readonly version = APP_VERSION;

  constructor(private postService: PostService) {}

  ngOnInit(): void {
    this.postService.getFeed(0, 3).subscribe({
      next: page => {
        const posts: FeedPostResponse[] = page?.content ?? [];
        this.recent = posts.slice(0, 3).map(p => this.toRecent(p));
        this.loading = false;
      },
      error: () => {
        this.recent = [];
        this.loading = false;
      },
    });
  }

  /** The byline exactly as the public API returns it: masked posts carry no author. */
  private toRecent(p: FeedPostResponse): RecentPost {
    const anonymous = p.isAnonymous || !p.authorUsername;
    const who = anonymous ? 'Anonymous' : (p.authorDisplayName || p.authorUsername!);
    return {
      id: p.id,
      title: p.title,
      preview: plainPreview(p.content, 200),
      anonymous,
      who,
      initials: anonymous ? '?' : initialsOf(who),
      avatarUrl: anonymous ? null : p.authorAvatarUrl,
      where: p.communityName,
      when: timeAgo(p.createdAt),
    };
  }
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
}
