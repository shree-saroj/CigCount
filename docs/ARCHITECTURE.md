# Architecture

CigCount is a single-screen-at-a-time NSH app written in TypeScript/TSX. It is
deliberately small, but split into layers so that business rules, persistence,
and UI can be understood, changed and tested independently.

## Layers

```
┌──────────────────────────────────────────────────────────────┐
│  App shell        App.tsx (entry) → src/app/App.tsx          │
│                   src/app/navigation.ts (routes + NavStack)  │
├───────────────────────────┬──────────────────────────────────┤
│  Screens                  │  Components                      │
│  src/screens/*Page.tsx    │  src/components/*.tsx            │
│  one page per route       │  buttons, header, empty state    │
├───────────────────────────┴──────────────────────────────────┤
│  State            src/state/store.ts                         │
│  reactive data + write-through persistence + undo session    │
├──────────────────────────────────────────────────────────────┤
│  Domain           src/domain/model.ts   pure data & rules    │
│                   src/domain/money.ts   paise parsing/format │
│                   src/domain/format.ts  UI wording helpers   │
└──────────────────────────────────────────────────────────────┘
```

Dependencies point downward only:

- `src/domain/*` imports nothing from the app (and no NSH runtime APIs); all
  functions are pure and return new objects instead of mutating their inputs.
- `src/state/store.ts` depends on `domain` and NSH's `signal`/`Storage`. It is
  the only place that reads or writes persisted data.
- `src/screens/*` depend on `domain`, `state`, `components` and the shared
  navigation stack. They contain presentation, local form state and dialogs.
- `src/app/*` composes the navigation stack and maps routes to screens.
- The root `App.tsx` is only the entry module (`mount(App)`), so `nsh test`
  still discovers tests across the whole repository.

## Directory map

```text
.
├── App.tsx                     # NSH entry: mounts the root component
├── src/
│   ├── app/
│   │   ├── App.tsx             # loading gate + NavStack route switch
│   │   └── navigation.ts       # Route union and nav stack singleton
│   ├── components/             # reusable UI primitives
│   │   ├── Buttons.tsx         # Primary/Secondary/Danger/Stepper buttons
│   │   ├── EmptyState.tsx
│   │   ├── Header.tsx
│   │   └── index.ts            # public component exports
│   ├── domain/                 # pure, framework-free logic
│   │   ├── model.ts            # shops, items, counts, settlement, repair
│   │   ├── money.ts            # paise (integer) money + date formatting
│   │   └── format.ts           # plain-English summaries shared by screens
│   ├── screens/                # one file per route
│   │   ├── ShopsPage.tsx       # home: all shops + overall total
│   │   ├── ShopPage.tsx        # one shop: counters, settle, undo banner
│   │   ├── ShopFormPage.tsx    # add / edit / delete a shop
│   │   ├── ItemFormPage.tsx    # add / edit / delete an item
│   │   └── HistoryPage.tsx     # per-shop settlement history
│   └── state/
│       └── store.ts            # reactive store + Storage persistence
├── tests/
│   ├── app.test.tsx            # end-to-end headless UI flows
│   ├── model.test.ts           # domain rules + save repair
│   ├── money.test.ts           # paise parsing and formatting
│   └── format.test.ts          # wording helpers
├── assets/icon.png             # launcher icon (1024×1024)
├── scripts/package-android.sh  # builds both APKs into dist/
├── docs/
│   ├── README.md               # documentation index
│   ├── ARCHITECTURE.md         # this document
│   ├── DEVELOPMENT.md          # setup, tasks, testing, packaging, release
│   └── PRIVACY.md              # storage, Android Auto Backup, permissions
├── .github/workflows/ci.yml    # check + test on every push / PR
├── .nsh_version                # NSH version used by CI (0.11.1)
├── mise.toml                   # pinned toolchains and tasks (dev, check, test, package)
├── nsh.json                    # app identity, version, capabilities, SDK levels, backup
├── CHANGELOG.md                # version history
├── CONTRIBUTING.md             # conventions and PR checklist
├── LICENSE                     # MIT License
└── tsconfig.json               # extends NSH's generated base config
```

App metadata lives in `nsh.json`: display name, package id
(`com.saroj.cigcount`), `version`/`build`, icon path, empty network
capabilities, Android `minSdk` 26 / `targetSdk` 36, and `allowBackup: true`.
`.nsh_version` pins the NSH release for CI while `mise.toml` pins the same
version for local development.

## Data model

Everything lives in one immutable `AppData` value (schema version 1):

```ts
interface AppData {
  version: 1;
  shops: Shop[];          // { id, name, items: Item[] }
  history: Settlement[];  // newest first
}

interface Item {
  id: string;
  name: string;
  price: number;          // paise per piece (integer)
  count: number;          // 0..MAX_COUNT (9999)
}

interface Settlement {
  id: string;
  shopId: string;
  at: number;             // epoch milliseconds
  total: number;          // paise
  items: SettledItem[];   // snapshot: { itemId, name, price, count }
}
```

Rules worth knowing:

- **Money is always an integer number of paise** (1 rupee = 100 paise). Parsing
  and formatting live in `money.ts`; totals never use floating-point rupees.
- **Settling** snapshots only items with `count > 0`, computes the total from
  the snapshot, prepends the settlement to `history` and zeroes every count.
  Items and prices stay so the next count is one tap away.
- **Undo** removes the session's last settlement and adds its counts back to
  items that still exist (items deleted in the meantime are not recreated).
  Counts added after settling are kept.
- **Names** are trimmed, limited to 40 characters and unique per scope
  (case-insensitive): shop names globally, item names within a shop.
- **Deleting a shop** also deletes its history; deleting a history entry never
  changes current counts.
- `parseData` treats stored JSON as untrusted: malformed records are skipped,
  bad numbers clamped or rounded, duplicate ids dropped, missing ids generated
  and history totals recomputed from item snapshots.

## State and persistence

`createStore()` in `src/state/store.ts` owns:

- `data`: reactive `signal<AppData>` (the single source of truth for screens),
- `ready`: `signal<boolean>` until the initial load finishes,
- `undoInfo`: `signal<Settlement | null>`, the only session-only state.

Every action (`addShop`, `changeCount`, `settle`, …) calls a pure domain
function and writes the result through `save()`, which updates the signal and
persists the entire `AppData` as JSON under the NSH `Storage` key
`cigcount.v1`. Writes are serialized by `Storage`, so the latest state wins even
on rapid taps. Load failures fall back to empty data rather than blocking the
app.

Screens never touch `Storage` directly and never mutate `AppData`; they call
store actions, which keeps persistence and undo rules in one place.

On Android the saved value lives in the app's private sandbox
(`files/nsh/com.saroj.cigcount/storage.json`). Because `nsh.json` leaves
Android's Auto Backup enabled (`allowBackup: true`, no exclusion rules),
Android may copy it to the phone's Google backup and restore it on reinstall.
See [PRIVACY.md](PRIVACY.md) for the user-facing details and caveats.

## Navigation

There is one native `NavStack` (`createNavStack<Route>`), so Android system
back, predictive back and header back all pop the same stack:

| Route | Screen | Purpose |
| --- | --- | --- |
| `shops` | `ShopsPage` | home: total outstanding, shop list |
| `shop { shopId }` | `ShopPage` | counters, settle, undo banner |
| `shopForm { shopId? }` | `ShopFormPage` | create or edit a shop |
| `itemForm { shopId, itemId? }` | `ItemFormPage` | create or edit an item |
| `history { shopId }` | `HistoryPage` | settlements for one shop |

Destroying or deleting a record while a form is open is handled gracefully:
forms check whether their shop/item still exists and show a "not found" state
with a way back.

## Testing

`nsh test` runs everything headlessly, against the real TSX bundle:

- `tests/app.test.tsx` drives the UI through `open("../App.tsx")` — adding
  shops/items, counting, settling and undoing, validation, edit/delete dialogs,
  persistence across reloads, corrupted saves and Android platform mode.
- `tests/model.test.ts`, `money.test.ts` and `format.test.ts` pin down pure
  rules and edge cases directly.

`tests/app.test.tsx` is the contract for user-visible behaviour; domain tests
are the fast safety net when changing rules.

## Build and release

`mise.toml` pins NSH, JDK 21 and the Android SDK (including NDK 27 so NSH
compiles a lean runtime with only the features the app uses). `mise run package`
runs `scripts/package-android.sh`, producing a universal APK and an
`arm64-v8a`-only APK in `dist/` with a `SHA256SUMS` file. CI (`.github/workflows/ci.yml`)
installs the NSH version from `.nsh_version` and runs `nsh check` and `nsh test`
on Ubuntu 24.04; packaging is kept local because of the Android SDK/NDK
download and first-build compile time.

Setup, signing, release steps and troubleshooting are in
[DEVELOPMENT.md](DEVELOPMENT.md). The documentation index is
[docs/README.md](README.md).
