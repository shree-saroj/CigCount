# Contributing

Thanks for considering a change to CigCount. It is a small offline app; the
guiding principle is to keep it tiny, fast and easy to trust.

## Getting set up

Read [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for toolchain setup, the mise
tasks, testing and packaging. In short:

```sh
mise install
mise run check
mise run test
```

## Project conventions

- **Architecture:** dependencies point one way — `src/screens` and
  `src/components` → `src/state` → `src/domain`. See
  [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- **Domain stays pure:** `src/domain/*` contains plain TypeScript with no NSH
  imports, no I/O and no mutation of its inputs. Add rules and edge cases here
  with unit tests in `tests/`.
- **Storage lives in one place:** only `src/state/store.ts` reads or writes
  `Storage`. Screens call store actions; they never touch saved data directly.
- **Changing the saved shape:** keep `parseData` able to repair or skip
  malformed older data. If a format change cannot be handled in place, bump
  `version` / the storage key and document the migration.
- **Screens:** one file per route in `src/screens`, reusable primitives in
  `src/components`. Keep `testID`s stable — the UI tests in
  `tests/app.test.tsx` rely on them.
- **Money:** always integer paise. Use helpers from `src/domain/money.ts`;
  never accumulate totals in floating-point rupees.
- **Privacy:** keep the app fully offline. Don't add network capabilities,
  analytics, ads or third-party SDKs. Data stays local except Android's own
  Auto Backup; document any change to that in `docs/PRIVACY.md`.
- **UI text:** English only, currency shown as `Rs` (NPR).
- **Dependencies:** prefer none. If something is truly needed, explain why in
  the pull request.

## Checks before a pull request

1. `mise run check` is clean.
2. `mise run test` passes (add or update tests for behaviour changes).
3. User-visible changes are listed in [CHANGELOG.md](CHANGELOG.md) under
   `Unreleased`.
4. Docs are updated when the structure, routes, build steps or data handling
   change (README, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT.md`,
   `docs/PRIVACY.md`).
5. Nothing generated or private is staged: no `.nsh/`, `target/`, `dist/`,
   APKs, keystores or `.env*` files.

## Commits and pull requests

- Keep commits small and focused; write the summary in the imperative mood
  (e.g. "Fix count clamp on quick taps").
- Describe what changed, why, and how you tested it. Mention if you could not
  test on a real Android device.
- One topic per pull request. Include a before/after note for UI changes when
  useful.
- By contributing you agree that your changes are provided under the project's
  repository terms (there is currently no separate license file).

## Reporting issues

Open an issue on GitHub with steps to reproduce, what you expected and what
happened. Please don't include real shop names, personal khata data or device
identifiers; use made-up examples instead.
