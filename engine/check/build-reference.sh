#!/bin/zsh
setopt extendedglob
# Results of the app itself (its unchanged files, compiled for the Mac with Xcode) → engine/check/build/reference.jsonl
set -euo pipefail
APP=${APP:-$HOME/Denklem-SwiftUI}
SOURCES=$APP/Denklem/Denklem
HERE=${0:A:h}
mkdir -p $HERE/build
cp $HERE/reference.swift $HERE/build/main.swift
xcrun swiftc -swift-version 5 -O -suppress-warnings -o $HERE/build/reference $HERE/build/main.swift \
  $SOURCES/Constants/*.swift $SOURCES/Models/Calculation/*.swift $SOURCES/Models/Domain/*.swift \
  $SOURCES/Models/Data/*.swift~*Content*.swift~*/AboutData.swift \
  $SOURCES/Localization/{LocalizationKeys,LocalizationHelper,MinimumFeeNote,NoAgreementFeeNote,DisputeType+ShortName}.swift \
  $SOURCES/Extensions/Foundation/*.swift \
  $SOURCES/Views/Screens/TimeCalculation/{TimeLimit,TimeCalculationViewModel}.swift
$HERE/build/reference > $HERE/build/reference.jsonl
wc -l < $HERE/build/reference.jsonl
