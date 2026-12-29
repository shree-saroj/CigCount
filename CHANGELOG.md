# Changelog

All notable changes to CigCount are documented in this file. The format is
based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) and the
project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- MIT License ([`LICENSE`](LICENSE)); documentation updated to reference it.

## [1.0.0] - 2026-12-29

### Added

- Offline shop-credit (khata) tracking: shops, items with names and prices in
  Nepalese rupees (paise stored as integers), and +/− counters per item.
- Running totals per shop and across all shops, with plain-English summaries.
- Settle flow with confirmation, per-shop settlement history (date, items,
  quantities, prices, total) and an in-session Undo banner that restores counts.
- History management: all-time totals per shop and deleting individual entries.
- Shop/item editing and deletion with validation (unique names, price checks)
  and confirmation dialogs when data would be lost.
- Persistence in app-private NSH `Storage` (`cigcount.v1`), with repair of
  malformed or duplicated saved data on load.
- Android Auto Backup enabled so data survives uninstall/reinstall when the
  phone's Google backup is on; documented caveats for devices without Google
  services and factory resets.
- Native NSH UI (Rust shell, TSX) with a single `NavStack` for Android system
  and predictive back, safe-area padding and a 1024×1024 launcher icon.
- Layered source layout (`src/domain`, `src/state`, `src/components`,
  `src/screens`, `src/app`) and 9 headless tests (4 UI flows, 5 domain/money).
- Tooling and docs: mise-pinned toolchains and tasks (`dev`, `check`, `test`,
  `package`), `scripts/package-android.sh` producing universal and arm64-only
  lean-runtime APKs in `dist/`, GitHub Actions CI pinned by `.nsh_version`,
  explicit Android `minSdk` 26 / `targetSdk` 36 in `nsh.json`, `.editorconfig`,
  `.gitattributes`, README, architecture, development, privacy, contributing
  and changelog guides.
