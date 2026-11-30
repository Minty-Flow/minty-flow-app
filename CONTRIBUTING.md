# Contributing to Minty Flow

Thanks for taking the time to help out. Minty Flow is a local-first personal
finance app built with Expo / React Native. Bug reports, translations, and
pull requests are all welcome.

By participating you agree to abide by the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to contribute

- **Report a bug** — open an issue with steps to reproduce, expected vs. actual
  behaviour, device / OS, and app version.
- **Suggest a feature** — open an issue describing the problem it solves before
  writing code, so we can agree on the approach.
- **Add a translation** — see the [Translation guide](#translation-guide)
  below. No coding experience needed.
- **Fix or build something** — see below.

## Development setup

Prerequisites: Node.js 22.13+ (or 24.3+), pnpm, Android Studio (with an AVD) or Xcode.

```bash
pnpm install
pnpm prebuild        # generate native projects (first run / after native dep changes)
pnpm android         # or: pnpm ios (macOS only)
```

Native modules (`expo-sqlite`, MMKV) require a **dev build** — Expo Go will not
work.

### Dev app and release app

The everyday scripts build **Dev Minty Flow**: its own app id
(`com.mintyflow.tracker.dev`) and its own data, installed next to the real app,
never on top of it. This is the default and needs no env file. Only
`APP_VARIANT=production`, which `build:release` sets, builds the real app.

```bash
pnpm prebuild        # android/ for Dev Minty Flow
pnpm android         # debug build of Dev Minty Flow
pnpm build           # release APKs of Dev Minty Flow (android/app/build/outputs/apk/release)

pnpm build:release   # the real Minty Flow: Play bundle and release APKs
```

`build:release` regenerates `android/` for the real app. `pnpm android` and
`pnpm build` notice that and regenerate it for the dev app before building. On
iOS, run `pnpm prebuild` yourself. Always release through `build:release`:
running Gradle by hand would embed the dev config in the real app. Nothing
changes when `dev` is merged into `main`.

To sign a release build, copy `.env.local.example` to `.env.local` and fill in
the keystore passwords.

## Branch and PR flow

`main` holds what has shipped. `dev` is the integration and testing branch.
Work happens on short-lived `feat/*`, `fix/*`, `chore/*` branches.

```
issue (Backlog → Ready)
  └─ feat/xyz ── draft PR → dev ──▶ In progress
       └─ merge into dev ─────────▶ In review   (test on dev build)
            └─ dev → main PR (Closes #n) ──▶ Done
```

1. **Start.** `git switch dev && git pull && git switch -c feat/xyz`. Open a
   draft PR into `dev` with `Closes #n` in the body (moves the card to
   _In progress_).
2. **Work.** Conventional Commits, one logical change per PR. CI runs only on
   PRs into `main`, not on PRs into `dev`, so run `pnpm verify` (lint,
   number-formatting check, `tsc --noEmit`, tests) before merging.
3. **Merge to dev.** Mark the PR ready and merge (squash is fine). The card
   moves to _In review_. Delete the temp branch and test from `dev`.
4. **Release.** When `dev` is validated, open a PR `dev → main` repeating the
   `Closes #n` lines (omit issues still waiting). Merging closes the issues
   and the project sets them to _Done_. Build the store release from `main`
   with `pnpm build:release`.
5. **Hotfix.** Branch off `main` as `fix/*`, PR into `main`, then merge `main`
   back into `dev`.

Only `Closes #n` in a PR into `main` closes an issue; the `board-sync`
workflow reads those lines on PRs into `dev` to move the board cards.

### Coding agents

- Commit freely on a `feat/*`, `fix/*`, `chore/*` or `perf/*` branch off `dev`.
  Never commit to `main` or `dev`.
- Do not push, and do not open or update a PR, until the repository owner has
  approved. A push is the point where other people can see the work.
- Open PRs as drafts.

## Checks

The pre-commit hook (husky) runs these automatically and they must all pass:

```bash
pnpm structure                # regenerate docs/STRUCTURE.md
pnpm lint:fix                 # Biome check + autofix
pnpm check-number-formatting  # centralized money-formatting rules
pnpm types                    # tsc --noEmit
```

The hook does not run the tests. Run `pnpm verify` (lint, number formatting,
types and Vitest) before every PR.

Tests run with Vitest. They live in a root `__tests__/` folder that mirrors
`src/` (`src/utils/money.ts` is tested by `__tests__/utils/money.test.ts`), the
layout Expo recommends. Nothing test-related sits in `src/`, and `src/app` stays
route-only. Shared helpers go in `__tests__/helpers/`, imported as
`@tests/helpers/...`.

Tests cover pure data-layer logic and services against an in-memory SQLite; UI
is verified by running the app. To test a service, mock `~/database/drizzle/db`
with `createTestDb()` from `@tests/helpers/create-test-db` (see
`__tests__/database/services/balance-service.test.ts`). Add a regression test
with every data-layer fix.

## Translation guide

Minty Flow's interface text lives in JSON files under
`src/i18n/translation/` — `en.json` is the source of truth, `ar.json` is the
Arabic translation. Adding a language means adding one more file there.

You do **not** need a working dev build to translate. You only need a text
editor and, ideally, the repo cloned so the checks can run.

### Steps

1. **Pick your language code.** Use the [ISO 639-1][iso639] two-letter code
   (e.g. `fr` for French, `es` for Spanish). For a regional variant use
   `code-REGION` (e.g. `pt-BR`).
2. **Copy the source file.** Duplicate `src/i18n/translation/en.json` to
   `src/i18n/translation/<code>.json`.
3. **Translate the values, never the keys.** In `"home.greeting": "Good
   morning"`, only `Good morning` changes. Leave everything on the left of the
   colon exactly as it is.
4. **Keep the placeholders.** Tokens like `{{count}}`, `{{name}}`, or `%s` must
   appear untouched in your translation — they are filled in at runtime. Word
   order around them can change.
5. **Mind the length.** Some strings sit in tight buttons and labels. Prefer a
   short natural phrasing over a literal one that overflows.
6. **Register the language** so the app can offer it: add an entry to
   `src/i18n/language.constants.ts` and load the new file in
   `src/i18n/config.ts` (follow how `ar` is wired up). If you are not
   comfortable editing these two files, submit the JSON file alone and note it
   in your PR — a maintainer will wire it in.
7. **Right-to-left languages** (Hebrew, Persian, …): the language → direction
   check currently lives in `src/stores/language.store.ts` (search for
   `LangCodeEnum.AR`). Extend that check to include your code; layout
   mirroring is handled from there. Flag this in your PR if unsure.
8. **Run the check** (if you have the repo set up):

   ```bash
   pnpm check-i18n-keys
   ```

   It fails if any key from `en.json` is missing in your file. Fix reported
   keys until it passes.
9. **Open a PR** titled `i18n: add <Language>`. Mention any strings you were
   unsure about so reviewers can help.

### Updating an existing translation

Found a wrong or awkward string? Edit the value directly in that language's
JSON file and open a PR — small fixes are very welcome and don't need an issue
first.

### Credit

Every translator is credited by name or handle in the **Supported languages**
section of the README. Tell us in the PR how you'd like to be listed (or if
you'd rather not be).

[iso639]: https://en.wikipedia.org/wiki/List_of_ISO_639_language_codes

## Code style

- TypeScript strict — no `any`. `const` over `let`; prefer immutability.
- Early returns; keep functions under ~50 lines.
- No `console.*` — use `src/utils/logger.ts`.
- Biome owns formatting and import order (packages → `~/` aliases → relative).
- All styles use the `StyleSheet.create((t) => …)` callback form, in
  co-located `*.styles.ts` files.
- Money is always stored and passed as integer minor units. Use
  `src/utils/money.ts` and `src/components/money.tsx` — never hand-roll with
  `parseFloat`, `toFixed`, or `Intl.NumberFormat`.
- Comment only when the _why_ is non-obvious. Prefixes: `BUG`, `FIXME`,
  `HACK`, `XXX`, `TODO`.

See [`docs/STRUCTURE.md`](docs/STRUCTURE.md) for the full project layout.

## License

Contributions are licensed under the same license as this project (see
[LICENSE](LICENSE)).
