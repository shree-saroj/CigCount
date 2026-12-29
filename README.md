# CigCount

[![CI](https://github.com/shree-saroj/CigCount/actions/workflows/ci.yml/badge.svg)](https://github.com/shree-saroj/CigCount/actions/workflows/ci.yml)
![Platform](https://img.shields.io/badge/platform-Android%208.0%2B-3ddc84)
![Built with NSH](https://img.shields.io/badge/built%20with-NSH%200.11.1-111827)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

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

## Documentation

| Document | What it covers |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Layers, data model, persistence, navigation, testing approach |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Toolchain setup, mise tasks, device/desktop runs, testing, packaging, signing, release checklist |
| [docs/PRIVACY.md](docs/PRIVACY.md) | What is stored, Android Auto Backup details, permissions, deleting data |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Conventions and checks before opening a pull request |
| [CHANGELOG.md](CHANGELOG.md) | What changed in each version |
| [LICENSE](LICENSE) | MIT License |

The full docs index is at [docs/README.md](docs/README.md).

## Quick start

Toolchains are pinned with [mise](https://mise.jdx.dev) (`nsh 0.11.1`, JDK 21,
Android SDK 36 + NDK 27):

```sh
mise install                    # NSH, JDK and Android SDK from mise.toml
mise run check                  # type-check + lint (Tailwind classes, config, …)
mise run test                   # 9 headless tests (4 UI flows + 5 domain/money)
mise run dev                    # run on the Linux desktop or a USB-connected phone
mise run package                # build both Android APKs into dist/
```

The first Android package builds NSH's lean runtime for two ABIs (about 25 min,
cached under `target/`); later builds take seconds. It needs the Rust Android
targets, which are installed once with:

```sh
rustup target add aarch64-linux-android armv7-linux-androideabi
```

Without them, packaging still works using NSH's larger prebuilt runtime. Full
setup, testing notes and troubleshooting are in
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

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
├── docs/                       # architecture, development, privacy docs
├── .github/workflows/ci.yml    # CI: nsh check + nsh test
├── CHANGELOG.md                # version history
├── CONTRIBUTING.md             # conventions and PR checklist
├── LICENSE                     # MIT License
├── mise.toml                   # pinned toolchains and tasks (dev, check, test, package)
├── .nsh_version                # NSH version used by CI
├── nsh.json                    # app id, version, icon, capabilities, Android settings
└── tsconfig.json
```

The code is organised in layers with dependencies pointing one way:
**screens/components → state → domain**. `src/domain` is pure TypeScript with no
NSH imports, `src/state/store.ts` is the only module that touches storage, and
the root `App.tsx` only mounts the app. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full picture.

## Building and installing

```sh
mise run package
```

This runs `scripts/package-android.sh` and writes:

| APK | ABIs | Size | SHA-256 |
| --- | --- | --- | --- |
| `dist/CigCount.apk` | `arm64-v8a` + `armeabi-v7a` — every Android phone | **22.6 MiB** (23,688,001 B) | `9418dd06…4ef3a0` |
| `dist/CigCount-arm64-v8a.apk` | `arm64-v8a` only — 64-bit phones, 2016 and newer | **11.9 MiB** (12,448,506 B) | `469a12ab…1cab93` |

`dist/SHA256SUMS` lists the full hashes of the latest build. `dist/`, `.nsh/`
and `target/` are ignored by Git.

- **Lean runtime:** with the Android NDK and Rust targets present,
  `nsh package` builds `libnsh.so` with only the features the app uses (`js`,
  `svg`) instead of the all-features prebuilt runtime — 22.6 MB instead of
  42.7 MB.
- **Custom builds:** `mise exec -- nsh package --target android --abi arm64-v8a`
  builds a single ABI into `.nsh/out/CigCount.apk`.
- **Signing:** the APKs are signed with the standard debug key (APK Signature
  Scheme v2/v3), fine for sideloading. For a store release, pass
  `--keystore … --key-alias …` with `NSH_KEYSTORE_PASSWORD` set;
  `--format aab` builds a Play Store bundle. Details and a release checklist
  are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#packaging-and-signing).
- **Manifest notes:** NSH's manifest always declares `INTERNET` and
  `ACCESS_NETWORK_STATE`, though CigCount declares no allowed network hosts and
  never uses them. Minimum Android 8.0 (API 26); targets Android 16 (API 36),
  pinned in `nsh.json`.

Install on a phone with USB debugging on:

```sh
adb install dist/CigCount.apk
```

## Data, backup and privacy

- Everything is kept on the phone in the app's private storage as one JSON
  value (`cigcount.v1`, in `files/nsh/com.saroj.cigcount/storage.json`).
  Nothing is sent anywhere: the app declares empty network capabilities
  (`hosts: []`) and has no analytics, ads or accounts.
- **Survives uninstall → reinstall:** Android **Auto Backup** is enabled
  (`android.allowBackup: true`, no exclusions). When Android's backup is on
  (Google account, Wi-Fi + charging + idle), the data is backed up and restored
  automatically when the app is installed again — from a store, `adb install`,
  or during new-phone setup. Android backs up about once a day; to force a
  backup before uninstalling, run
  `adb shell bmgr backupnow com.saroj.cigcount`. Without a backup transport
  (e.g. phones without Google services) or with backup off, data is local and
  removed on uninstall.
- **Factory reset:** local data is gone. A Google cloud backup already uploaded
  to your account is not erased by the reset; delete it or turn off device
  backup in your Google account if you don't want it there.
- Money is stored as whole paise (integers), so totals never drift. Malformed
  or partial saved data is repaired on load instead of crashing the app.
- UI language: English. Currency: `Rs` (NPR).

The full details — what is stored, permissions, backup requirements and how to
delete data — are in [docs/PRIVACY.md](docs/PRIVACY.md).

## Testing

```sh
mise run test
```

| File | Covers |
| --- | --- |
| `tests/app.test.tsx` | End-to-end UI flows: counting, settling and undo, validation, edit/delete dialogs, persistence across reloads, corrupted saves, Android mode |
| `tests/model.test.ts` | Shops/items CRUD, immutability, count clamping, settlement/undo/history rules, save repair |
| `tests/money.test.ts` | Paise parsing, Nepali-style grouping, date formatting |
| `tests/format.test.ts` | Summary wording helpers |

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#testing) for the testing approach.

## Contributing

Contributions are welcome — read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[development guide](docs/DEVELOPMENT.md) first. User-visible changes should be
recorded in [CHANGELOG.md](CHANGELOG.md).

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Saroj.
