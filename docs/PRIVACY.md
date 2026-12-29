# Privacy and data

CigCount is an offline notebook for shop credit (khata). It has no accounts, no
analytics, no ads, no third-party SDKs and makes no network requests. This page
explains exactly what the app stores and what Android may do with it.

## What is stored

Everything the app saves lives in one JSON value under the NSH `Storage` key
`cigcount.v1` in the app's private storage. On Android that is inside the
app's sandbox, normally:

```text
files/nsh/com.saroj.cigcount/storage.json
```

The stored data is:

- shop names and their items (name, price per piece in paise, current count);
- settlement history: date/time of each settlement, its total in paise, and
  the item name, price and quantity of each line at the time of settling.

No contacts, location, device identifiers, photos, or usage logs are collected.
The app requests no runtime permissions (camera, storage, microphone, …).

## Network

`nsh.json` declares an empty network capability (`"network": { "hosts": [] }`),
so NSH's sandbox denies network requests from the app. The app code does not
import or call any networking API.

The APK manifest still lists `INTERNET` and `ACCESS_NETWORK_STATE`. Those are
added by the NSH application framework itself to every Android package it
builds; they are not used by CigCount. There is no `usesCleartextTraffic`
exception and no other permission.

## Android Auto Backup (survives uninstall → reinstall)

CigCount sets `"allowBackup": true` in `nsh.json` (Android's default, with no
exclusion rules). When Android's backup is switched on, Android's **Auto
Backup** may copy the app's private data — including `storage.json` — to the
Google account backed up on the phone, and restore it automatically when the
app is installed again:

- on the Play Store, `adb install`, or another installer;
- during setup of a new phone signed in to the same backup account.

What that means in practice:

- **Requirements:** Android's backup must be enabled (Settings → System →
  Backup, or the equivalent in Google settings), a backup transport such as
  Google Drive/Google One must be active, and the phone needs Wi-Fi, charging
  and idle time. Android normally backs up at most about once a day, so the
  last few minutes of changes may not be included yet. To force a backup of
  the app before uninstalling (with USB debugging on):
  ```sh
  adb shell bmgr backupnow com.saroj.cigcount
  ```
- **No Google services / backup off:** the data stays local and uninstalling
  the app deletes it.
- **Factory reset:** local data is erased by the reset. A copy that Auto
  Backup already uploaded to your Google account is not erased by resetting
  the phone and can be restored on setup.

You can see and delete Auto Backup data from your Google account's backup
settings (Google Drive/Google One → Backups, or your device's system backup
settings). Turning off device backup stops future copies; deleting the backup
there removes the existing cloud copy.

## Deleting data

- **Inside the app:** delete a shop (this also deletes its history), delete
  individual history entries, or remove items. To wipe everything, delete all
  shops. Deleting a shop is permanent once confirmed; the Undo banner only
  applies to the settlement made in the current session.
- **Uninstall:** deletes the app's local storage. If Auto Backup is enabled,
  a cloud copy may remain and be restored on reinstall.
- **Cloud copy:** remove it in your Google account's backup settings as
  described above.

## Reporting

Please don't paste real khata data, shop names or phone details into public
issues. See the [project README](../README.md) and
[contributing guide](../CONTRIBUTING.md) for how to get in touch.
