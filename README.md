# gmail-filter-parser

A one-page tool for editing the senders in a Gmail filter. Paste the filter from Gmail, add, remove, reorder or sort the senders, and copy the replacement back into Gmail's filter editor. It is for anyone whose filters have grown too long to edit in Gmail's own small text fields.

## Use

Open [milosrandelovic.github.io/gmail-filter-parser](https://milosrandelovic.github.io/gmail-filter-parser/), or open `public/index.html` from a checkout. The page is one HTML file with no dependencies, and it sends nothing you paste anywhere: its content security policy blocks requests, and the script does not navigate.

It reads the sender list from any of these places:

| Pasted from                         | Example                                                                                        |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| The filter list in Gmail's settings | `Matches: (from:(news@example.com OR offers@example.org)) Do this: Skip Inbox`                 |
| The From field                      | `news@example.com OR offers@example.org`, with or without parentheses                          |
| The Includes the words field        | `from:(news@example.com OR offers@example.org)`, or `from:` on each sender with `OR` or braces |

The replacement comes in two versions: the bare list for the From field, and `from:(…)` for the Includes the words field.

- Only senders are handled. Other conditions, such as a subject, are not carried over, so when a field holds them, replace only its `from:` part.
- Duplicates are merged, also when they differ only in case or in quotes or angle brackets around an address.
- Sorting groups senders by their base domain, so `mail.example.co.nz` sits beside `example.co.nz`.
- `from:a@example.com OR b@example.org`, without parentheses, is read as two senders. In a Gmail search the `from:` may cover only the first, so the replacement can match different mail.
- Text that cannot be read whole as a sender list leaves the current list as it is, and the page says why.
- Without `from:`, a single name counts as ordinary text unless it is in quotes; add it by hand instead.
- When a paste holds several separate `from:` conditions, not joined by `OR` or braces, as several filters do, only the first with senders is read, and the page says so.
- A name of several words is written in parentheses beside other senders, as in `(Jane Doe) OR news@example.com`, so that its words stay together.

## Develop

```sh
npm ci
npm run lint
npm run test
```

`npm run lint:fix` applies the formatting. Reload `public/index.html` in a browser to see a change; there is no build.

## Release

Every merge to `main` publishes `public/` to GitHub Pages.
