# Padel Galaxy

A Vite + React single-page app with Firebase behind it. What it does, how to run it and how it is deployed: [README.md](README.md). How to test it: [TESTING.md](TESTING.md).

## Design

The app follows Google's Material 3 and is used with one hand on a phone, next to a court. Before changing how anything looks or behaves on screen, read two skills:

- `material-3`: components, sizes, colour roles, layout and navigation. It is written for Compose and `@material/web`: take the design from it, not the libraries.
- `modern-web-guidance`: the Chrome team's guides for the browser side (forms, keyboard, dialogs, scrolling, accessibility, performance).

Skills aren't in the repository. If they are missing:

```bash
npx skills add GoogleChrome/modern-web-guidance --skill modern-web-guidance -a claude-code
npx skills add hamen/material-3-skill --skill material-3 -a claude-code
```

Build with what is in `src/components/ui/` and `src/components/shell/`. Colours come from the tokens in `src/index.css`, never as hex or `dark:` classes.

## Bars and scrolling

**Never pin anything to the browser's viewport.** iOS moves the page when the keyboard opens, and `fixed` or `sticky` bars were left in the middle of the screen.

- The document doesn't scroll. Bars are rows of `components/shell/app-shell.tsx` and only `<main id="contenido">` scrolls.
- A page puts its bars in place with `PageHeader`, `ActionBar` and `Fab`.
- Heights use `dvh` or `svh` minus `var(--keyboard, 0px)`, never `vh`.
- `src/pinned-bars.test.ts` fails, and stops the deploy, when a file breaks this. Fix the file, not the test.
- Check changes to bars, forms or dialogs in the iOS Simulator with the keyboard open. Desktop Chrome doesn't show these problems.

## Data

- Every change to a pozo's `matches` goes through `stampSchedule` (`src/lib/pozo/codec.ts`), or the rules refuse it.
- `firestore.rules` and the indexes aren't deployed by CI. See the README.
