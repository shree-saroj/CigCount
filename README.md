# CigCount

[![CI](https://github.com/shree-saroj/CigCount/actions/workflows/ci.yml/badge.svg)](https://github.com/shree-saroj/CigCount/actions/workflows/ci.yml)
![Platform](https://img.shields.io/badge/platform-Android%208.0%2B-3ddc84)
![Built with NSH](https://img.shields.io/badge/built%20with-NSH%200.11.1-111827)

A tiny, fully offline Android app for keeping track of what you take on credit
(khata) at each shop. Built with [NSH](https://nsh.dev) (Rust native shell, TSX
UI) — no web view, no accounts, no network.

## Features

- **Shops** — add each shop you buy from; the home screen shows the total
  outstanding across all shops and how many shops still have a pending tab.
- **Items** — every shop has its own item list (name + price in Nepalese
  rupees, paise allowed). Tap **+** / **−** to count what you took; each line
  and the shop total update immediately.
- **Settle** — resets the counts to zero and saves a snapshot (date, items,
  quantities, prices, total) to that shop's history. An **Undo** banner on the
  shop screen puts the counts back and removes the history entry.
- **History** — per shop, newest first, with an all-time settled total. Entries
  can be deleted individually (current counts are left alone).
- **Edit / delete** — rename shops and items, change prices (counts re-total at
  the new price), and delete with a confirmation when there is data to lose.

## Project structure

```text
.
├── App.tsx                     # NSH entry module: mounts the root component
├── src/
│   ├── app/                    # composition root: App shell + navigation routes
│   ├── components/             # reusable UI primitives (buttons, header, empty state)
│   ├── domain/                 # pure logic: model, money (paise), wording helpers
│   ├── screens/                # one file per page (Shops, Shop, forms, History)
│   └── state/                  # reactive store + Storage persistence
├── tests/                      # headless UI flows + domain unit tests
├── assets/icon.png             # launcher icon (1024×1024)
├── scripts/package-android.sh  # builds both Android APKs into dist/
├── docs/ARCHITECTURE.md        # layers, data model, persistence, navigation
├── .github/workflows/ci.yml    # CI: nsh check + nsh test
├── mise.toml                   # pinned toolchains and developer tasks
├── nsh.json                    # app identity, capabilities, Android settings
└── tsconfig.json
```

The code is organised in layers with dependencies pointing one way:
**screens/components → state → domain**. `src/domain` is pure TypeScript with no
NSH imports, `src/state/store.ts` is the only module that touches storage, and
the root `App.tsx` only mounts the app. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full picture.

## Development

Toolchains are pinned with [mise](https://mise.jdx.dev), so prefix commands with
`mise exec --` or use the tasks below:

```sh
mise install                    # NSH 0.11.1, JDK 21, Android SDK 36 + NDK 27
mise run check                  # type-check + lint (Tailwind classes, config, …)
mise run test                   # 9 headless tests (4 UI flows + 5 domain/money)
mise run package                # build Android APKs into dist/ (see below)
mise exec -- nsh run            # run on Linux desktop or a connected Android phone
```

`nsh run` with a USB-connected phone uses `adb reverse` for hot reload; on this
Linux machine it also runs as a desktop app (needs GTK 4.14+).

Alternatively run NSH directly: `mise exec -- nsh check`, `mise exec -- nsh test`,
`mise exec -- nsh package --target android`.

Screens are native NSH components on a single `NavStack`, so Android's system
back gesture and predictive back pop pages as expected.

## Building and installing

```sh
mise run package
```

This runs `scripts/package-android.sh` and writes:

| APK | ABIs | Size | SHA-256 |
| --- | --- | --- | --- |
| `dist/CigCount.apk` | `arm64-v8a` + `armeabi-v7a` — every Android phone | **22.6 MiB** (23,688,001 B) | `9418dd06…4ef3a0` |
| `dist/CigCount-arm64-v8a.apk` | `arm64-v8a` only — 64-bit phones, 2016 and newer | **11.9 MiB** (12,448,506 B) | `469a12ab…1cab93` |

`dist/SHA256SUMS` lists the full hashes of the latest build. Build outputs are
ignored by Git.

- **Lean runtime:** with the Android NDK and the Rust Android targets present,
  `nsh package` builds `libnsh.so` with only the features this app uses
  (`js`, `svg`) instead of the all-features prebuilt runtime — 22.6 MB instead
  of 42.7 MB. The first build compiles the runtime for each ABI (about 25 min,
  cached under `target/`); later builds take seconds.
  ```sh
  rustup target add aarch64-linux-android armv7-linux-androideabi
  ```
  `mise.toml` installs `ndk;27.2.12479018` with the Android SDK. Without them,
  packaging still works, just with the larger prebuilt runtime.
- **Single ABI / custom output:** `mise exec -- nsh package --target android
  --abi arm64-v8a` (writes to `.nsh/out/CigCount.apk`).
- **Signing:** the APKs are signed with the standard debug key (verified with
  APK Signature Scheme v2/v3) — fine for sideloading. For a store release,
  create a keystore and pass `--keystore release.jks --key-alias <alias>` with
  `NSH_KEYSTORE_PASSWORD` set; `--format aab` builds a Play Store bundle.
- NSH's manifest always declares `INTERNET` and `ACCESS_NETWORK_STATE`, even
  though CigCount never touches the network.

Install on a phone with USB debugging on:

```sh
adb install dist/CigCount.apk
```

Minimum Android version: 8.0 (API 26); targets Android 16 (API 36).

## Data, backup and privacy

- Everything is kept in the app's private storage as one JSON value
  (`cigcount.v1`, in `files/nsh/com.saroj.cigcount/storage.json`). The app
  declares empty network capabilities (`hosts: []`) and never sends anything
  itself.
- **Survives uninstall → reinstall:** the app takes part in Android's
  **Auto Backup** (`android.allowBackup` is left at Android's default, `true`,
  with no exclusion rules). Android backs up the app's data to the phone's
  Google backup (up to 25 MB per app; CigCount's data is a few KB) and restores
  it automatically when the app is installed again — from the Play Store, via
  `adb install`, or during new-phone setup. It needs Android's backup switched
  on (Settings → System → Backup, a Google account, Wi-Fi + charging + idle;
  Android backs up at most once a day, so run
  `adb shell bmgr backupnow com.saroj.cigcount` if you want to force one before
  uninstalling). Without a backup transport (e.g. phones without Google
  services) the data stays local and is removed with the app.
- **Factory reset:** local data is gone. A Google cloud backup in your account
  is not erased by resetting the phone; turn off device backup or delete the
  app's backup in your Google account if you don't want it there.
- Money is stored as whole paise (integer), so totals never drift from
  floating-point rounding.
- Malformed or partial saved data is repaired on load instead of crashing the
  app (see `parseData` in `src/domain/model.ts`).
- UI language: English. Currency: `Rs` (NPR).

## Testing

```sh
mise run test
```

- `tests/app.test.tsx` — end-to-end UI flows through `open("../App.tsx")`:
  counting, settling and undo, validation, edit/delete dialogs, persistence
  across reloads, corrupted saves, and Android platform mode.
- `tests/model.test.ts` — shop/item CRUD, immutability, count clamping,
  settlement/undo/history rules and save repair.
- `tests/money.test.ts` — paise parsing, Nepali-style grouping, date format.
- `tests/format.test.ts` — summary wording helpers.
