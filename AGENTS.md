# Rules for working on Window Seat

Lili's rules for all her code projects are on the Notion page
[Code rules](https://app.notion.com/p/445990de904f81e19d75d776c1a6a399). That page is the current
version, so read it before writing or reviewing code here. Where this file and the page differ,
the page wins.

Window Seat is HTML and JavaScript, so the TypeScript rules on that page (shared types and no `any`)
don't apply.

## Rules for this repo

- A game is one self-contained `games/<slug>/index.html` that makes no network requests, with a
  `game.json` beside it. The README's "Adding a game" section has the steps.
- Never edit `games.json` or the README's Games list by hand. Both are rebuilt on `main`.
- The site itself uses no packages. The ones in `package.json` are only for the checks below.
- Every game is loosely sky or flight themed, and has a name of its own.

## Automatic checks

`npm install` once, then:

- `npm run check` checks names, braces, and formatting in the files the branch changes.
- `npm run fix` formats those files and adds missing braces. Names are fixed by hand.
- `npm test` runs the tests for the tools.

Run the tests and the check before each commit. Pull requests run both too.

A file the branch doesn't touch is never checked, and shouldn't be reformatted on its own. The
first time a pull request touches an older game, the whole file is brought up to the rules, so put
that cleanup in its own commit, apart from the real change.

The name and brace rules are in `eslint.config.mjs`. Formatting is Prettier with 100-character
lines, set in `.prettierrc.json`.
