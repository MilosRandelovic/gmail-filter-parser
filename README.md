# gmail-filter-parser

A one-page tool for editing the senders in a Gmail filter. Paste the filter from Gmail, add, remove, reorder or sort the senders, and copy the replacement back into Gmail's filter editor. It is for anyone whose filters have grown too long to edit in Gmail's own small text fields.

## Use

Open [milosrandelovic.github.io/gmail-filter-parser](https://milosrandelovic.github.io/gmail-filter-parser/), or open `public/index.html` from a checkout. The page is one HTML file with no dependencies, and its content security policy stops it from sending what you paste anywhere.

It reads the sender list from any of these places:

| Pasted from                         | Example                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------ |
| The filter list in Gmail's settings | `Matches: (from:(news@example.com OR offers@example.org)) Do this: Skip Inbox` |
| The From field                      | `news@example.com OR offers@example.org`, with or without parentheses          |
| The Has the words field             | `from:(news@example.com OR offers@example.org)`, or `from:` on each sender     |

The replacement comes in two versions: the bare list for the From field, and `from:(…)` for the Has the words field.

- Only senders are handled. Other conditions, such as a subject, are not carried over, so when a field holds them, replace only its `from:` part.
- Senders that differ only in case are merged.
- Sorting groups senders by their base domain, so `mail.example.co.nz` sits beside `example.co.nz`.
- Text that cannot be read as a sender list leaves the current list as it is and says so.

## Develop

```sh
npm ci
npm run lint
npm run test
```

`npm run lint:fix` applies the formatting. Reload `public/index.html` in a browser to see a change; there is no build.

## Release

Every merge to `main` publishes `public/` to GitHub Pages.
