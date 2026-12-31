# Yearly

Chrome new-tab extension in plain JavaScript, no build step. `newtab/` is also
served as a web demo by GitHub Pages.

## Before every commit

- Run `npm install` once per clone. It also turns on the pre-commit hook.
- `npm run check` must pass. Never skip it with `--no-verify`.
- Add a scenario to `scripts/check.js` for each new feature.
- Extras are started through `optional()` in `main.js`, so one that fails
  cannot blank the page.

## After publishing the demo

GitHub Pages lets browsers keep old files for 10 minutes. Test a normal reload
as well as a hard reload, since old and new files can be mixed.

## Release zip

Only `manifest.json`, `icons/`, `images/` and `newtab/`.

## Telling users what's new

For every significant release (something a user would want to know about):

- Update `newtab/src/components/WhatsNew.js`: change `RELEASE` and the list.
  Existing users then see the popup once. Leave `RELEASE` alone for small fixes,
  or everyone sees the popup again.
- Cover the same feature in the first-run tour (`OnboardingModal.js`), since new
  users do not see the popup.
