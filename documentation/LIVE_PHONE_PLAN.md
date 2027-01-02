# Live phone on the home page

## Goal

A visitor of denklem.org uses the app on the page: a phone beside the introduction, with working calculations. People
without an iPhone get the fee as well.

## The one rule

The website never has a calculation of its own. The fee and the end dates come from the calculation files of the app
(`Denklem-SwiftUI`, `Models/` and `Constants/`), compiled to WebAssembly. The page only draws the screens and writes
the numbers in Turkish or English format. The files of the app are read, never changed.

The rules of the forms are the app's too: the engine contains its view models. They decide which answer updates the
fee, which one hides it, what is missing and what an error says. `Web/Forms.swift` sets their answers and lists their
state, `phone.ts` draws it.

## Parts

| Part | Where | Task |
|---|---|---|
| Engine | `engine/` | Swift package: copies of the app files (not in git), and in `Web/` the bridge to the page and small substitutes for Apple's libraries |
| Build script | `scripts/build-engine.sh` | copies the app files, builds, writes `src/assets/engine/denklem.bin` and the texts of the app |
| Check | `engine/check/` | the app's files, compiled for the Mac, answer about 45,000 questions in Turkish and English, with random walks through every form; the website has to give the same numbers, marks and texts |
| Phone | `src/components/phone/` | the screens, in HTML and CSS |
| Home page | `src/components/HomePage.astro` | introduction, phone, App Store button |
| Paper plane | `src/components/PaperPlane.astro` | flies to the Mediation Fee button every 20 seconds until the visitor uses the phone |
| App page | `src/components/AppPage.astro`, `src/assets/screens/` | pictures of the app in both languages |
| Footer | `src/components/Footer.astro` | the same on every page, ends with the grass of the app |

The tools (Swift 6.4.4 of swift.org and its WebAssembly SDK) are in the folder `Denklem-Web-Tools` of the home folder, apart from Xcode.
The finished file is in git, so GitHub needs no Swift.

## Screens

1. Home of the phone: the cards of the app.
2. The seven forms with their details: Mediation Fee, Tenancy, Consumer, Reinstatement, Serial Disputes, SMM, Attorney Fee.
3. Time: day of the assignment, one card per time limit.

Not on the page: the share button and the letter of the Ministry in the details of the consumer dispute.
Two results (tenancy with both claims, consumer who pays) are explained as in the app, `resultCard` in `views.ts`. The article
of the tenancy fee is a link to the journal; the app contains the file.
No Legislation and no Settings: language and dark mode follow the page.

Wide screen: introduction left, phone right. Small screen: no frame, full width.
The phone is a neutral drawing, not a picture of an iPhone.

## Steps

1. Engine, check, phone with Mediation Fee and Time, home page: published 2026-12-27
2. The other six forms, paper plane, new pictures on the App page, privacy text, new footer
3. Two results of the tenancy mediation fee, explained results of the consumer dispute (app of 2026-12-27)
4. 2027 tariff (December 29, 2026): new engine, no question about the dispute type, stamp duty card, note beside the year,
   "2027" in the headline, guide with the 2027 amounts and the page `changes-2027`, announcement (2.7.0 on the App Store)

A push to `master` publishes at once: only after a yes.

## When a tariff changes

After the app has the new tariff: `scripts/build-engine.sh`, `engine/check/build-reference.sh`, `node engine/check/check.mjs`
("0 different"), `npm run build`. Nothing is typed into the website.

## Guide, announcements, privacy (December 27, 2026)

The blog became the guide: one question per page, no dates in the list, no cards.

| Page | Where | How to change it |
|---|---|---|
| Guide | `src/content/guide/tr`, `en` (same file names), `src/components/GuideList.astro`, `GuidePage.astro`, `guide.ts` | a new file in both folders is a new question; `form` names the form the button opens |
| Announcements | `src/components/NewsPage.astro` | one more entry on top of the list; dates are those of the App Store |
| Privacy | not on this site: `/privacy/` and `/en/privacy/` lead to the GitHub pages of the repositories `denklem-privacy` (tr), `Denklem-privacy-en`, `Denklem-sekretess-sv` | the app and App Store Connect use the same three pages; change the text in all three `index.html` files |
| Old addresses | `redirects` in `astro.config.mjs` | |

- A link such as `/#tenancy` or `/#time` opens that form in the phone of the home page (`openAddress` in `phone.ts`).
- Every amount in the guide comes from the app's engine. With the next tariff: new amounts and examples in `src/content/guide/`,
  the year and the date in `src/components/guide.ts`, the headline and texts in `src/components/HomePage.astro`, an announcement.
- The note beside the year appears in January and February like in the app, on this site also in December as soon as the
  next tariff is in the engine (`yearNote` in `Web/Forms.swift`).

## Version 2.7.1 of the app (branch `feature/2.7.1`)
- Time: the cards start with the dispute types and both end dates, "Son Gün" is orange, the details list the types without articles.
- Consumer: number of parties in every year. It changes no amount, the details name what may be added for more than two.
- One reached party is possible for 2027 (`fewestParties` comes from the app). An empty field goes back to two.
- `yearNote` now has the same rule as the app: also in December.
- Check: all numbers of parties are asked, 0 different; engine before and after: 0 different for every earlier question.

## App 2.7.1 on the App Store (January 2, 2027)

- Home: the larger Mediation Fee card with the calculator and a thin arrow, 1.1 x as high as a small card.
- Shorter notes, straight from the app (`build-engine.sh`, app 4454358); check: 4,750,870 comparisons, 0 different.
- The calculator also stands for the mediation fee in the list of the home page and in the guide; `card-go` and `card-custom` are gone.
- Announcement 2.7.1.
