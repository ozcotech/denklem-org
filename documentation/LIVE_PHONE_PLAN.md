# Live phone on the home page

## Goal

A visitor of denklem.org uses the app on the page: a phone beside the introduction, with working calculations. People
without an iPhone get the fee as well.

## The one rule

The website never has a calculation of its own. The fee and the end dates come from the calculation files of the app
(`Denklem-SwiftUI`, `Models/` and `Constants/`), compiled to WebAssembly. The page only draws the screens and writes
the numbers in Turkish or English format. The files of the app are read, never changed.

## Parts

| Part | Where | Task |
|---|---|---|
| Engine | `engine/` | Swift package: copies of the app files (not in git) and one bridge file |
| Build script | `scripts/build-engine.sh` | copies the app files, builds, writes `src/assets/engine/denklem.bin` and the texts of the app |
| Check | `engine/check/` | compares the website with results written by the app code on the Mac |
| Phone | `src/components/phone/` | the screens, in HTML and CSS |
| Home page | `src/pages/index.astro`, `src/pages/en/index.astro` | introduction, phone, App Store button |

The tools (Swift 6.4.4 of swift.org and its WebAssembly SDK) are in the folder `Denklem-Web-Tools` of the home folder, apart from Xcode.
The finished file is in git, so GitHub needs no Swift.

## Screens

1. Home of the phone: the cards of the app; those that do not work on the page yet lead to the App Store.
2. Mediation Fee: the same questions, defaults and rules as in the app, fee, details.
3. Time: day of the assignment, one card per time limit.
4. Later, after a yes: Tenancy, Consumer, Reinstatement, Serial Disputes, SMM, Attorney Fee.

No Legislation and no Settings: language and dark mode follow the page.

Wide screen: introduction left, phone right. Small screen: no frame, full width.
The phone is a neutral drawing, not a picture of an iPhone.

## Steps

1. Engine and check
2. Phone with Mediation Fee and Time
3. Home page around it, both languages, light and dark
4. The user looks at it on the Mac, then changes
5. Publish together with app version 2.7.0 and the 2027 tariff. A push to `master` publishes at once: only after a yes.

## When a tariff changes

Run `scripts/build-engine.sh` and the check after the app has the new tariff. Nothing is typed into the website.
