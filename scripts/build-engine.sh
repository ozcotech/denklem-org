#!/bin/zsh
setopt extendedglob
# Builds src/assets/engine/denklem.bin from the calculation files of the app. Run it after every change of a tariff.
#   APP    folder of the app (Denklem-SwiftUI)
#   TOOLS  folder with the Swift toolchain of swift.org and its WebAssembly SDK
set -euo pipefail

SITE=${0:A:h:h}
APP=${APP:-$HOME/Denklem-SwiftUI}
TOOLS=${TOOLS:-$HOME/Denklem-Web-Tools}
SOURCES=$APP/Denklem/Denklem
COPIES=$SITE/engine/Sources/DenklemEngine/App

# 1. Copies of the app files. Only the import lines go: the few things the files need from Apple's libraries are in
#    Web/Substitutes.swift and Web/Days.swift. The check below stops the build if anything else differs.
rm -rf "$COPIES" && mkdir -p "$COPIES"
files=(
  $SOURCES/Constants/*.swift~*/AppConstants.swift
  $SOURCES/Models/Calculation/*.swift
  $SOURCES/Models/Domain/*.swift
  $SOURCES/Models/Data/*.swift~*Content*.swift~*/AboutData.swift
  $SOURCES/Localization/{LocalizationKeys,MinimumFeeNote,NoAgreementFeeNote,PartyCountRows,DisputeType+ShortName,CourtType+ShortName}.swift
  $SOURCES/Views/Screens/{MediationFee,TenancySpecial,ConsumerDispute,Reinstatement,SerialDisputes,SMMCalculation}/*ViewModel.swift
  $SOURCES/Views/Screens/{AttorneyFee,TimeCalculation}/*ViewModel.swift
  $SOURCES/Views/Screens/TimeCalculation/TimeLimit.swift
)
for file in $files; do
  copy=$COPIES/${file:t}
  sed -E 's/^import (Foundation|SwiftUI|Combine)$//' "$file" > "$copy"
  if diff <(grep -v '^import ' "$file") <(grep -v '^import ' "$copy") | grep -q '^[<>] *[^ ]'; then
    echo "Copy differs from the app: ${file:t}"; exit 1
  fi
done
echo "Copied ${#files} files of the app ($(git -C $APP log -1 --format=%h))"

# 2. Build
SWIFT=$TOOLS/toolchain/usr/bin/swift
cd "$SITE/engine"
NO_COLOR=1 $SWIFT build -c release --swift-sdks-path "$TOOLS/sdks" --swift-sdk swift-6.4.4-RELEASE_wasm -Xswiftc -Osize --disable-index-store
built=$($SWIFT build -c release --swift-sdks-path "$TOOLS/sdks" --swift-sdk swift-6.4.4-RELEASE_wasm --show-bin-path)/DenklemEngine.wasm
[[ -s $built ]] || { echo "No engine at $built"; exit 1 }

# 3. Smaller file for the page: only features every browser has, then packed
OUT=$SITE/src/assets/engine
mkdir -p "$OUT"
$TOOLS/binaryen/bin/wasm-opt --mvp-features --enable-bulk-memory --enable-bulk-memory-opt --enable-sign-ext \
  --enable-nontrapping-float-to-int --enable-mutable-globals --enable-multivalue --enable-reference-types \
  -Oz --strip-debug --strip-producers --strip-target-features "$built" -o "$SITE/engine/.build/denklem.wasm"
gzip -9nc "$SITE/engine/.build/denklem.wasm" > "$OUT/denklem.bin"
ls -l "$OUT/denklem.bin" | awk '{print $5/1000000 " MB"}'

# 4. Texts
APP=$APP node "$SITE/scripts/export-texts.mjs"
