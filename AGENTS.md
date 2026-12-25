# AGENTS.md

## Repository scope

A static page that edits the sender list of a Gmail filter. `public/index.html` is the whole app, and GitHub Pages serves it. A sender is one entry of that list: an address, a domain pattern such as `*@example.com`, or a name, quoted or not. The replacement is what the page writes from the list, once for each field of Gmail's filter editor it can go into.

## Architecture

- The app is one HTML file with its styles and script inline, no framework, no build and no runtime dependency, because it must also work when the file is saved or opened from disk. The npm packages here only lint and test it.
- `public/` is everything that is served, uploaded as it stands.
- The script is plain JavaScript, so there is no `tsconfig.json` and no `build:check`. The function declarations at the top level of a classic script are properties of `window`, and the tests call some of them there; a module script would hide them.
- `setSenders` is the only place that changes `senders`, and it redraws the list and both replacements from it, so they cannot get out of step. The other state is `draggedIndex`, which lasts for one drag.
- Each filter in a paste is parsed as a whole into a tree (`parseSearch`), and senders are taken only from a `from:` condition, or from a paste without one, that is nothing but a list (`sendersIn`). Do not scan the text for senders instead, because what a scan skips, such as an exclusion around a group, changes which mail the replacement matches.

## Conventions

- Biome formats and lints the HTML with its inline CSS and JavaScript, as the `html` settings in `biome.json` set out; its HTML formatter is off by default.
- Dependencies use `^` ranges; the committed lockfile pins them. Versions come from Bump, Miloš's dependency checker.

## Safety invariants

- Pasted filters are private. The page's content security policy allows no source but its inline style and script, so the browser refuses to load anything or to send a request or a form; do not loosen it or load anything from another host. The policy does not stop navigation, which can carry data in the address, so never navigate or link with senders in the URL; only review holds that.
- The repository is public. Examples and test inputs use invented senders on `example.*` or similar domains, never a real filter, because a filter shows who its owner hears from.
- Senders reach the page through `textContent`, `setAttribute` and a field's `value` only, never as HTML, because the text is pasted from elsewhere.

## Behaviour

- A paste is read wherever it comes from in Gmail: the settings page, the From field or the Includes the words field, with or without parentheses, because Miloš has met both.
- A sender list that cannot be read whole, with `from:` or without, leaves the list alone, and the page says why, because replacing the list would lose the user's edits and a partly read condition would match different mail. The parser makes these refusals and the tests list them; do not turn one into a partial read.
- An unquoted address beside the `from:` condition refuses the paste, unless it is excluded or the value of another operator, because it is more likely a sender that has lost its `OR` than a condition of its own. In a paste that begins partway through a filter, such an address in that part refuses the paste too when the part has no `from:` with senders, because it is probably the rest of a sender list.
- `AND` directly inside braces refuses the paste, whichever condition the braces belong to, because braces join with `OR`.
- `from:a OR b` is read as two senders, although `from:` may cover only the first in a Gmail search and the replacement then matches different mail. The page is for sender lists, and there that text is far more likely a list that has lost its parentheses. For the same reason `Jane Doe OR a@example.com` is read as a name and an address.
- Without `from:`, a lone unquoted name is refused, because it cannot be told from ordinary text. It can be added by hand.
- Beside other senders, an unquoted name of several words is written in parentheses, so that its words stay together around the `OR`.
- Only copies that differ in case, or in quotes or angle brackets around an address, are merged. `example.com`, `@example.com` and `*@example.com`, a pattern and its quoted form, an address that a listed domain covers, and a name with and without quotes all stay separate, because it is not known that Gmail treats them alike, or the user may have listed both on purpose, and dropping one could change which mail matches.
- Filters copied together from the settings page are read in order up to the first `from:` condition with senders. The page says so when the paste holds more: a second `from:` condition with senders in the same filter, another filter that mentions `from:`, or the rest of another filter at the start. Another filter is judged only by whether it mentions `from:`, even in an exclusion, because later filters are not parsed. Joining them would change what each matches.
- Other conditions of the filter are left out, and the page says so.
- Only the `from:` condition is written back; the page and the README tell the user to replace only that part.
- `baseDomain` knows the common second-level registry labels under country codes, not the whole public suffix list, because it only decides the sort order.

## Tests

Vitest with jsdom. `test/index.test.js` loads the real `public/index.html`, runs its script and works the page as a user would, except that it checks reordering through `moveSender`, because jsdom has no layout, and the sort key through `baseDomain`. The drag handlers, the clipboard and the look of the page are checked by hand in a browser.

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
