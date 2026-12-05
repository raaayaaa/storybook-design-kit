# Design kit for Storybook

A Storybook add-on for designers: see every journey of your app as a map, check screens for accessibility and the design system, test the content, and edit the real screens.

**[Open the demo](https://raaayaaa.github.io/storybook-design-kit/)** (Edit runs only on your computer, so the demo doesn't have it.)

![A journey map in Storybook: the app's real screens in stages, with the lines between them](docs/journey-map.png)

## What's inside

- **Journey maps:** every journey of the app as a map of its real screens, in stages, read from the code or written in a small file.
- **Screen sizes:** phone, tablet, desktop, side by side.
- **Accessibility:** simulate vision and text size, tap targets, focus order, issues on the screen.
- **Design system check:** what on the screen isn't from the app's tokens and components.
- **Content:** long text, right to left, other scripts.
- **Edit and notes:** change text on the screen, save it into the code, and leave notes.

![The Design kit panel beside a screen](docs/design-kit.jpg)

## Status

An experiment. I'm a designer, and I built this with AI to explore how designers could work in Storybook. Use it as it is: there's no support. The journey map is the most experimental part. Pull requests are welcome.

## Try it

Pawprint, a small made-up dog app, is here as the example. The kit is in `design-kit/`. Needs Node 22.18 or newer.

```sh
npm install
npx playwright install chromium   # for the pictures on the journey maps
npm run storybook                 # opens http://localhost:6006
```

Works with Storybook 10 and 11. Journey maps work with React only; the other parts also with Vue, Svelte, Angular and web components. To add the kit to your own Storybook, see [`design-kit/README.md`](design-kit/README.md).

## Made by

[Raya Boustan](https://www.linkedin.com/in/raayaa), designer. MIT licence.
