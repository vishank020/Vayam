# Frontend

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 18.2.21.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run the Karma/Jasmine suite headlessly:

```bash
npx ng test --watch=false --browsers=ChromeHeadless
```

`ng test` without flags starts watch mode and opens a browser. Specs live next to
the code they cover (`src/app/**/*.spec.ts`). The suites are
`src/app/core/time-ago.spec.ts` (relative-time boundaries),
`src/app/core/post-interaction.util.spec.ts` (optimistic vote/save and revert) and
`src/app/features/settings/pages/settings-page/settings-page.component.spec.ts`
(settings debounce/revert, the anonymous/theme paths and account-deletion
confirmation) and `src/app/core/theme.service.spec.ts` (light-first root,
derived `dark-theme`, system preference, toggle persistence) — **34 specs**.
CI runs the same headless command, plus the backend `verify` job.

## Running end-to-end tests

`npm run e2e` (`npx playwright test`) runs the layout checks in `e2e/`. They start
`ng serve` on :4300 themselves and mock every `/api` call (`e2e/fixtures.ts`, filled with
long words, a wide Markdown table and long names), so no backend is needed. Playwright
uses the installed Google Chrome, or `CHROME_BIN` if set; no browser download.

`e2e/overflow.spec.ts` fails when any main route scrolls sideways at 360, 768 or 1024px
(PLAN A-21) and names the innermost elements that are too wide. A new main route belongs
in its `ROUTES` list, and a new endpoint it calls belongs in the fixtures.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
