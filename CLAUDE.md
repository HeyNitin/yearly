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
