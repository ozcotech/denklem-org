#!/bin/zsh
setopt extendedglob
# Results of the app itself (its unchanged files, compiled for the Mac with Xcode) → engine/check/build/reference-{tr,en}.jsonl
set -euo pipefail
APP=${APP:-$HOME/Denklem-SwiftUI}
SOURCES=$APP/Denklem/Denklem
HERE=${0:A:h}
mkdir -p $HERE/build
cp $HERE/reference.swift $HERE/build/main.swift
# The app's texts beside the program, so that it finds them like the app does
xcrun xcstringstool compile $APP/Denklem/Localizable.xcstrings --output-directory $HERE/build
xcrun swiftc -swift-version 5 -O -wmo -num-threads 4 -suppress-warnings -o $HERE/build/reference $HERE/build/main.swift \
  $HERE/../Sources/DenklemEngine/Web/{Forms,JSON}.swift \
  $SOURCES/Constants/*.swift $SOURCES/Models/Calculation/*.swift $SOURCES/Models/Domain/*.swift \
  $SOURCES/Models/Data/*.swift~*Content*.swift~*/AboutData.swift \
  $SOURCES/Localization/*.swift $SOURCES/Extensions/Foundation/*.swift \
  $SOURCES/Managers/LocaleManager.swift $SOURCES/Utils/AmountFormatter.swift \
  $SOURCES/Views/Screens/{MediationFee,TenancySpecial,ConsumerDispute,Reinstatement,SerialDisputes,SMMCalculation}/*ViewModel.swift \
  $SOURCES/Views/Screens/{AttorneyFee,TimeCalculation}/*ViewModel.swift $SOURCES/Views/Screens/TimeCalculation/TimeLimit.swift
# The language as an argument of the settings: both programs run at the same time
for language in tr en; do $HERE/build/reference $language -selectedLanguage $language > $HERE/build/reference-$language.jsonl & done
wait
wc -lc $HERE/build/reference-*.jsonl
