import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * The landing moment at `/` (W4-03). Vayam is Sanskrit for "we": the page says that
 * once, shows the signed/anonymous duality once with a single sentence attributed
 * both ways, and offers one way in. The same page serves guests and signed-in users.
 */
@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="home" aria-labelledby="home-title">
      <h1 id="home-title" class="home-title">Vayam means <em>we</em>.</h1>
      <p class="home-lede">
        Students and developers write here: posts, questions, project notes.
        Put your name on what you write, or leave it off. Either way, the writing is what gets read.
      </p>

      <figure class="duality" aria-label="The same sentence, signed and anonymous">
        <blockquote class="duality-text">
          I rewrote the whole thing twice before it made sense to me.
        </blockquote>
        <figcaption class="duality-by">
          <span class="by by--signed">
            <span class="by-mark" aria-hidden="true">A</span>
            Signed by you
          </span>
          <span class="by-or">or</span>
          <span class="by by--anon">
            <span class="by-mark by-mark--anon" aria-hidden="true">?</span>
            Anonymous
          </span>
        </figcaption>
      </figure>

      <a routerLink="/feed" class="home-cta">Read the feed</a>
    </section>
  `,
  styles: [`
    .home {
      max-width: var(--container-feed);
      margin: 0 auto;
      padding: var(--sp-3xl) var(--sp-md);
    }

    .home-title {
      font-family: var(--font-read);
      font-size: var(--fs-4xl);
      font-weight: 600;
      line-height: 1.05;
      letter-spacing: -0.01em;
      color: var(--ink);
      margin: 0 0 var(--sp-lg);
    }
    .home-title em { font-style: italic; color: var(--signal); }

    .home-lede {
      font-family: var(--font-read);
      font-size: var(--fs-lg);
      line-height: var(--lh-read);
      color: var(--muted);
      max-width: var(--measure);
      margin: 0 0 var(--sp-2xl);
    }

    .duality {
      margin: 0 0 var(--sp-2xl);
      padding: var(--sp-lg) 0;
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
    }
    .duality-text {
      font-family: var(--font-read);
      font-size: var(--fs-xl);
      line-height: 1.4;
      color: var(--ink);
      margin: 0 0 var(--sp-md);
    }
    .duality-by {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--sp-sm) var(--sp-md);
      font-size: var(--fs-label);
      font-weight: 600;
      color: var(--ink);
    }
    .by { display: inline-flex; align-items: center; gap: var(--sp-sm); }
    .by--anon { color: var(--muted); }
    .by-or { color: var(--muted); font-weight: 400; }
    .by-mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: var(--r-round);
      background: var(--ink);
      color: var(--paper);
      font-size: var(--fs-xs);
    }
    .by-mark--anon { background: var(--rule); color: var(--muted); }

    .home-cta {
      display: inline-flex;
      align-items: center;
      padding: var(--sp-sm) var(--sp-lg);
      border-radius: var(--r-soft);
      background: var(--signal);
      color: var(--on-signal);
      font-size: var(--fs-base);
      font-weight: 600;
      text-decoration: none;
      transition: background-color 0.15s;
    }
    .home-cta:hover { background: var(--signal-strong); color: var(--on-signal); text-decoration: none; }

    @media (max-width: 767px) {
      .home { padding: var(--sp-2xl) var(--sp-md); }
      .home-title { font-size: var(--fs-3xl); }
      .duality-text { font-size: var(--fs-lg); }
    }
  `]
})
export class HomePageComponent {}
