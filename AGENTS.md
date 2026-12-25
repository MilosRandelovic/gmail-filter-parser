# AGENTS.md

## Repository scope

A static page that edits the sender list of a Gmail filter. `public/index.html` is the whole app, and GitHub Pages serves it.

## Architecture

- The app is one HTML file with its styles and script inline, no framework, no build and no runtime dependency, because it must also work when the file is saved or opened from disk. The npm packages here only lint and test it.
- `public/` is everything that is served, uploaded as it stands.
- The script is plain JavaScript, so there is no `tsconfig.json` and no `build:check`. Its functions are declared at the top level of a classic script, which makes them properties of `window`, and the tests call some of them there; a module script would hide them.
- `senders` is the only state. `setSenders` redraws the list and both outputs from it, so the outputs are never out of date with the list.

## Conventions

- Biome formats and lints the HTML with its inline CSS and JavaScript, through `html.experimentalFullSupportEnabled` in `biome.json`. Without that option it skips the script.
- Dependencies use `^` ranges; the committed lockfile pins them. Versions come from Bump.

## Safety invariants

- Pasted filters are private. The page's content security policy allows no source but its inline style and script, so the browser refuses any request it tries to make; do not loosen it or load anything from another host.
- The repository is public. Examples and test inputs use invented senders on `example.*` or similar domains, never a real filter, because a filter shows who its owner hears from.
- Senders reach the page through `textContent` and `setAttribute` only, never as HTML, because the text is pasted from elsewhere.

## Behaviour

- A paste is read wherever it comes from in Gmail: the settings page, the From field or the Has the words field, with or without parentheses. Gmail's own text is not consistent about the parentheses.
- A paste that cannot be read leaves the list alone and says so, because replacing the list with nothing would lose the user's edits.
- A nested group is flattened only when that keeps its meaning. A group of several words beside other senders, an excluded sender inside the list or another operator inside the group makes the condition unreadable rather than partly read.
- `from:a OR b` is read as two senders. Gmail applies `from:` only to the first, but the paste is taken as a sender list.
- When a paste holds several separate `from:` conditions, one is read and the page says so, because joining conditions of different filters would change what each matches.
- Only the `from:` condition is written back; the README tells the user to replace only that part.
- `baseDomain` knows the common second-level registry labels under country codes, not the whole public suffix list, because it only decides the sort order.

## Tests

Vitest with jsdom. `test/index.test.js` loads the real `public/index.html`, runs its script and works the page as a user would, except for dragging, whose reordering it checks through `moveSender` because jsdom has no layout or drag events. The clipboard and the look of the page are checked by hand in a browser.

## Release

Every merge to `main` publishes `public/` to GitHub Pages through `release.yml`. It runs no tests, because `ci.yml` tested the same tree on the pull request; that holds once branch protection on `main` requires the CI check and an up-to-date branch. The repository's Pages source must be set to GitHub Actions, which is Miloš's setting.

`CHANGELOG.md` is grouped by date under the rule in ai-tooling's `coding-standards/common.md` (Git), because the page has no version: each pull request that changes what users see files its lines under the day it was opened, in New Zealand time, newest first. There is no `Unreleased` section.

## Validation

```sh
npm ci
npm run lint
npm run test
```

`ci.yml` runs the same commands. After editing a workflow, run `actionlint`, because CI does not.
