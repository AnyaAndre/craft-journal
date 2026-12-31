# Sewing Journal

An iPhone app for sewing, knitting and crochet: projects, fabric and yarn stock, craft days and costs. React Native + Expo SDK 58, TypeScript. All data stays on the phone.

## Put it on your iPhone

**GitHub + Sideloadly (no Mac, free Apple ID).** Upload this folder's contents to a GitHub repository, including the hidden `.github` folder. Open Actions > Build iPhone app > Run workflow. Download `SewingJournal.ipa` from the finished run and install it with [Sideloadly](https://sideloadly.io). With a free Apple ID the app must be refreshed every 7 days; always use the same Apple ID so your data stays.

The other ways need [Node.js](https://nodejs.org) 22.13 or newer. Open a terminal in this folder and run `npm install` first.

**Expo Go (for trying it out).** Run `npx expo login`, then `npx expo start`. Log in to Expo Go on the iPhone with the same Expo account and scan the QR code. The App Store version of Expo Go must support SDK 58, and the computer must stay on.

**Mac with Xcode.** Change `ios.bundleIdentifier` in `app.json` to your own, then run `npx expo run:ios --device --configuration Release`.

**Paid Apple Developer account.** Change `ios.bundleIdentifier`, then use `npx eas-cli@latest build --platform ios`.

## Commands

| Command | Does |
|---|---|
| `npm start` | development server |
| `npm test` | unit tests for stock, time, cost and statistics |
| `npm run typecheck` | type check |
| `npm run preview` | builds `dist/preview.html`, the whole app in one browser page |

## Structure

    src/domain    types and pure functions: stock, time, cost, statistics, every change to the data
    src/i18n      English and Russian texts, plurals
    src/store     state, saving (SQLite on the phone, IndexedDB in the browser), photos
    src/ui        theme and reusable components
    src/screens   one file per screen
    tests         unit tests for src/domain

## Languages

English and Russian. The app follows the iPhone's language; Settings can override it. Texts are in `src/i18n/ru.ts`, keyed by the English original. A phrase without a translation fails `npm run typecheck`. The app name and permission prompts are in `locales/`.

## Rules the code relies on

- Durations are whole minutes, dates local `YYYY-MM-DD`.
- `on hand = bought − used ± corrections`, `free = on hand − reserved`. Only `stockOf()` computes this; it is never stored.
- Everything in My Supplies is one record type, `Fabric`, with a `kind`: fabric, yarn, sewing, tools or other. The type and its `cm` fields keep their first names so that saved data never has to be rewritten. `quantity.ts` turns them into real units:

  | Kind | Stored in | Shown as |
  |---|---|---|
  | fabric | centimetres | m and cm |
  | yarn | millionths of a skein | grams and meters from that yarn's own label, or skeins |
  | sewing, tools, other | pieces | pcs |

- An `Allocation` links an item to a project: a reservation until `usedCm` is set, then a record of what was used. Tools can't be reserved.
- Changes go through `domain/mutations.ts`. One that would over-reserve throws `RuleError` and nothing is saved.
- Materials are paid for once, when bought, then shared out to projects in the statistics.
- Time for an activity linked to several projects is split evenly between them. In the statistics it belongs to the crafts of those projects; without a project, to the craft of the activity itself, if it has one.

## Saved data versions

`domain/migrate.ts` upgrades older data when the app starts. Version 1 was sewing only; version 2 adds `craft` to projects and `kind` to supplies. The store keeps an untouched copy of the old data before the first upgrade. `tests/fixtures/v1.json` holds version 1 data with the figures that version showed; the tests require the same figures today.
