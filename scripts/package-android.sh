#!/usr/bin/env bash
# Build both Android APKs into dist/:
#   dist/CigCount.apk             universal (arm64-v8a + armeabi-v7a)
#   dist/CigCount-arm64-v8a.apk   arm64-v8a only
# Run through `mise run package` so the Android SDK and nsh are on PATH.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

out=dist
mkdir -p "$out"

echo "==> Building universal APK (arm64-v8a + armeabi-v7a)"
nsh package --target android
cp .nsh/out/CigCount.apk "$out/CigCount.apk"

echo "==> Building arm64-v8a-only APK"
nsh package --target android --abi arm64-v8a
cp .nsh/out/CigCount.apk "$out/CigCount-arm64-v8a.apk"

# Leave the universal build in .nsh/out, as a plain `nsh package` would.
cp "$out/CigCount.apk" .nsh/out/CigCount.apk

(
  cd "$out"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum CigCount.apk CigCount-arm64-v8a.apk > SHA256SUMS
  else
    shasum -a 256 CigCount.apk CigCount-arm64-v8a.apk > SHA256SUMS
  fi
  cat SHA256SUMS
)

echo "APKs written to $out/"
