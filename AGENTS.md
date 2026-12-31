# Padel Galaxy

A Vite + React single-page app with Firebase behind it. What it does, how to run it and how it is deployed: [README.md](README.md). How to test it: [TESTING.md](TESTING.md).

## Design

The app follows Google's Material 3 and is used with one hand on a phone, next to a court. Before changing how anything looks or behaves on screen, read these skills:

- `google-galaxy` and `ui-galaxy`: our own. The Google look, and the reading order and spaces of a screen.
- `material-3`: components, sizes, colour roles, layout and navigation. It is written for Compose and `@material/web`: take the design from it, not the libraries.
- `modern-web-guidance`: the Chrome team's guides for the browser side (forms, keyboard, dialogs, scrolling, accessibility, performance).

Skills aren't in the repository. Ours are in the `skills` folder next to it; if they are missing, link them:

```bash
ln -s ../../../skills/google-galaxy ../../../skills/ui-galaxy .claude/skills/
```

And the others:

```bash
npx skills add GoogleChrome/modern-web-guidance --skill modern-web-guidance -a claude-code
npx skills add hamen/material-3-skill --skill material-3 -a claude-code
```

Build with what is in `src/components/ui/` and `src/components/shell/`. Colours come from the tokens in `src/index.css`, never as hex or `dark:` classes.

The scale in use:

- Sides of cards, rows and pages on a phone: 16. Between sections: 32. Inside one: 16 or 8.
- Rows: 56 with one line, 72 with two. Table rows: 56.
- Section titles: 16/24 medium in the text's colour, never small and grey. `ListSection` does it.
- The filled blue is for the main action. What is selected uses `secondary`.
- Cards are plain. Colour goes on what needs attention, such as a pozo whose time is up: the figure and its line in full colour, on a `*-tint` background. `*-container` is for small things, like a badge.

The landing page has a palette of its own, a court at night: white, light grey panels, `court` for the few blocks that stand out and `ball` as the only accent. Its pictures of the app use it too (`landing.css`).

Measure a changed screen with `ui-galaxy`'s `scripts/measure-grid.js`.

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
