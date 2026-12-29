# Development

## Prerequisites

- [mise](https://mise.jdx.dev) — installs NSH 0.11.1, Temurin JDK 21 and the
  Android SDK 36 (including build-tools 35.0.1 and NDK 27.2.12479018).
- For the **lean** Android runtime: Rust with the Android targets
  (`rustup target add aarch64-linux-android armv7-linux-androideabi`). Without
  them packaging still works, using NSH's larger prebuilt runtime.
- Optional: `adb` + USB debugging for a physical phone; GTK 4.14+ for the
  Linux desktop runner (`mise run dev`).

```sh
git clone https://github.com/shree-saroj/CigCount.git
cd CigCount
mise install
rustup target add aarch64-linux-android armv7-linux-androideabi
```

The first `mise run package` compiles NSH's runtime for each Android ABI (about
25 minutes on a laptop); cargo caches it under `target/`, so later packages
take a few seconds. `nsh check` and `nsh test` need none of that and finish in
about a second after the first run.

## Tasks

| Command | What it does |
| --- | --- |
| `mise run check` | Type-check and lint (NSH source checks, Tailwind classes, `nsh.json`) |
| `mise run test` | Run the headless test suite (9 tests) |
| `mise run dev` | Run the app on the Linux desktop or a connected Android device |
| `mise run package` | Build both Android APKs into `dist/` with `SHA256SUMS` |

The same commands work through `mise exec -- <tool>`, e.g.
`mise exec -- nsh check`, `mise exec -- nsh test`,
`mise exec -- nsh package --target android`. `mise tasks ls` lists the tasks.

## Running

- **Android phone:** enable USB debugging, connect it, then `mise run dev`.
  NSH installs a development build, streams logs and live-reloads on changes
  over `adb reverse`.
- **Linux desktop:** `mise run dev` opens the same TSX app in a desktop window
  (needs GTK 4.14+; on Ubuntu 24.04 or newer install `libgtk-4-dev` if the
  window fails to open). Headless tests do not need GTK.

## Testing

Tests live in `tests/` and run against the real TSX bundle with `nsh test`
(no emulator or device needed):

| File | Covers |
| --- | --- |
| `tests/app.test.tsx` | End-to-end UI flows through `open("../App.tsx")`: add/count/settle/undo, validation, edit, delete confirmations, persistence across reloads, Android platform mode, corrupted storage recovery |
| `tests/model.test.ts` | Pure domain rules: shop/item CRUD, immutability, count clamp at `MAX_COUNT`, settlement/undo/history, `parseData` repair |
| `tests/money.test.ts` | Paise parsing/formatting (Nepali grouping), date formatting |
| `tests/format.test.ts` | Wording helpers used by the screens |

`tests/app.test.tsx` is the contract for user-visible behaviour and uses the
`testID`s in the screens. When changing a screen's flow or a testID, update the
UI test in the same change. Domain tests are fast and cover edge cases that are
awkward to reach through the UI.

`nsh test --coverage` writes an LCOV report to `.nsh/coverage/lcov.info`.

## Packaging and signing

```sh
mise run package
```

`scripts/package-android.sh` runs:

1. `nsh package --target android` → universal APK (`arm64-v8a` +
   `armeabi-v7a`) copied to `dist/CigCount.apk`;
2. `nsh package --target android --abi arm64-v8a` → 64-bit-only APK copied to
   `dist/CigCount-arm64-v8a.apk`;
3. copies the universal APK back to `.nsh/out/CigCount.apk` and writes
   `dist/SHA256SUMS` with full SHA-256 hashes.

Both APKs are built with the lean runtime (features `js` and `svg` only) when
the NDK and Rust Android targets are available — about 23.7 MB universal and
12.4 MB arm64-only, instead of 42.7 MB and 38.2 MB with the all-features
prebuilt runtime.

**Signing:** by default `nsh package` signs with the standard debug key, which
is fine for sideloading but not for store uploads. For a release build:

```sh
export NSH_KEYSTORE_PASSWORD='…'
mise exec -- nsh package --target android \
  --keystore /path/to/release.jks --key-alias cigcount
# Android App Bundle for Google Play:
mise exec -- nsh package --target android --format aab ...
```

Keep the keystore and passwords out of Git (`*.jks`, `*.keystore`,
`keystore.properties` and `.env*` are ignored). NSH's manifest always declares
`INTERNET` and `ACCESS_NETWORK_STATE`; CigCount declares no network hosts and
does not use them. See [PRIVACY.md](PRIVACY.md).

## Release checklist

1. Update [CHANGELOG.md](../CHANGELOG.md).
2. Bump `version` in `nsh.json`; raise `build` for every store upload.
3. `mise run check` and `mise run test`.
4. `mise run package`, verify `dist/SHA256SUMS`, install on a phone if
   available. Update the APK table in the README when publishing fresh builds.
5. Commit, tag (`git tag -a vX.Y.Z -m "CigCount X.Y.Z"`), and push with
   `git push --follow-tags`.

`.nsh_version` pins the NSH used by CI (`native-shell/setup-nsh@v1`);
`mise.toml` pins the same version for local development.

## Continuous integration

`.github/workflows/ci.yml` runs on Ubuntu 24.04 for every push to `main` and
every pull request: install NSH from `.nsh_version`, then `nsh check` and
`nsh test`. Packaging stays local because the Android SDK/NDK download and the
first runtime compile are heavy; CI never signs or uploads artifacts.

## Troubleshooting

- **"this app requires nsh …"** — run `mise install` to get the pinned NSH.
- **`nsh` not found** — prefix commands with `mise exec --` or use
  `mise run …`.
- **APK is ~43 MB** — the NDK or Rust Android targets are missing, so NSH
  used the prebuilt all-features runtime. Install the targets above and
  `mise install` the SDK; delete `target/` only if you need a clean rebuild.
- **Data did not come back after reinstall** — Auto Backup needs a Google
  backup transport, backup enabled and a completed backup before uninstall.
  Run `adb shell bmgr backupnow com.saroj.cigcount` first. With backup off or
  Google services unavailable, data is local to the install. See
  [PRIVACY.md](PRIVACY.md).
