# Yearly

Chrome new-tab extension in plain JavaScript, no build step. `newtab/` is also
served as a web demo by GitHub Pages.

## Running it locally

`python3 -m http.server 8000` from the repo root, then open
http://localhost:8000/newtab/. On localhost only, `web/dev.js` adds a pencil
beside the date, which stands in another day for today. It may not move into
`newtab/`.

## Before every commit

- Run `npm install` once per clone. It also turns on the pre-commit hook.
- `npm run check` must pass. Never skip it with `--no-verify`.
- Add a scenario to `scripts/check.js` for each new feature.
- Extras are started through `optional()` in `main.js`, so one that fails
  cannot blank the page.

## The phone app

`app/` is the Memory Jar as an Android app, built on `newtab/src/jar/` (see
`app/README.md`). A change to the jar or its backup changes both, and people use
both on one jar, so run `npm run check` in `app/` too. Never change the backup
file's format in a way older versions can't read.

## Before every release

Recheck everything against the code, not from memory, and report each line to
Nitin as updated or not needed. Do this again if features change after the check.

- New user: install fresh and click through every first-run tour step and any
  popup. No step may mention a screen or button that is gone.
- Existing user: upgrade with saved data from the last released version. Check
  the What's new popup, and that notes, tasks, dates and settings survive.
- Copy: home page, privacy page, README, manifest description, store
  description, permission reasons and data-use answers.
- Pictures and video: store screenshots, promo tiles, launch video and Short.
- Edge listing: the same copy and screenshots.

## After publishing the demo

GitHub Pages lets browsers keep old files for 10 minutes. Test a normal reload
as well as a hard reload, since old and new files can be mixed.

## Release zip

Only `manifest.json`, `icons/`, `images/` and `newtab/`. `web/` is for the website only, such as
click counts, and must never go in the zip.

## Telling users what's new

For every significant release (something a user would want to know about):

- Update `newtab/src/components/WhatsNew.js`: change `RELEASE` and the list.
  Existing users then see the popup once. Leave `RELEASE` alone for small fixes,
  or everyone sees the popup again.
- Cover the same feature in the first-run tour (`OnboardingModal.js`), since new
  users do not see the popup.
