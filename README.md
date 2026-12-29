# CigCount

A tiny, fully offline Android app for keeping track of what you take on credit
(khata) at each shop. Built with [NSH](https://nsh.dev) (Rust native shell, TSX
UI) — no web view, no accounts, no network.

## What it does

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
  app.
- UI language: English. Currency: `Rs` (NPR).

## Project layout

| File | Purpose |
| --- | --- |
| `App.tsx` | Screens (shops, shop tab, shop form, item form, history), navigation stack and wiring |
| `src/model.ts` | Pure data model: shops, items, counts, settling, undo, history, validation, save repair |
| `src/money.ts` | Rupee/paise parsing, Nepali-style grouping (`Rs 1,23,456.50`), date formatting |
| `src/store.ts` | Reactive singleton store; loads once and writes through to `Storage` on every change |
| `src/ui.tsx` | Shared buttons, header and empty state |
| `App.test.tsx` | End-to-end headless UI tests (flows, dialogs, validation, persistence, Android mode) |
| `src/model.test.ts` | Unit tests for money and the data model |
| `nsh.json` | App name, id (`com.saroj.cigcount`), icon, capabilities, Android settings |
| `icon.png` | Launcher icon (1024×1024; nsh resizes it for Android) |
| `mise.toml` | Pinned toolchain: nsh 0.11.1, Temurin JDK 21, Android SDK 36 + build-tools |

## Development

Toolchains are pinned with [mise](https://mise.jdx.dev), so prefix commands
with `mise exec --`:

```sh
mise exec -- nsh check          # type-check + lint (Tailwind class warnings, etc.)
mise exec -- nsh test           # 8 headless tests (4 UI flows + 4 model/money)
mise exec -- nsh run            # run on Linux desktop / connected Android device
```

Screens are native NSH components with a `NavStack`, so Android's system back
gesture and predictive back pop pages as expected. Each shop and the home
screen keep their own scroll position per pushed route.

## Building the Android APK

```sh
mise exec -- nsh package --target android
# → .nsh/out/CigCount.apk  (release build, both phone ABIs)
```

| APK | ABIs | Size | SHA-256 |
| --- | --- | --- | --- |
| `CigCount.apk` (copy in `.nsh/out/` too) | `arm64-v8a` + `armeabi-v7a` — every Android phone | **22.6 MiB** (23,688,001 B) | `5cbe6ba1…4d12f4` |
| `CigCount-arm64-v8a.apk` (also in `.nsh/out/`) | `arm64-v8a` only — 64-bit phones, 2016 and newer | **11.9 MiB** (12,448,506 B) | `786066ab…7fcc` |

The APKs are build outputs and are in `.gitignore`; the copies in this folder
are the latest local builds.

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
- **arm64-only:** `mise exec -- nsh package --target android --abi arm64-v8a`
  (writes to `.nsh/out/CigCount.apk`; the checked-in `CigCount-arm64-v8a.apk` is
  that build).
- **Signing:** the APKs are signed with the standard debug key (verified with
  APK Signature Scheme v2/v3) — fine for sideloading. For a store release,
  create a keystore and pass `--keystore release.jks --key-alias <alias>` with
  `NSH_KEYSTORE_PASSWORD` set; `--format aab` builds a Play Store bundle.
- NSH's manifest always declares `INTERNET` and `ACCESS_NETWORK_STATE`, even
  though CigCount never touches the network.

Install on a phone with USB debugging on:

```sh
adb install CigCount.apk
```

Minimum Android version: 8.0 (API 26); targets Android 16 (API 36).
