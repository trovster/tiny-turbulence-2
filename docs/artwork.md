# Tiny Turbulence 2 artwork

The tagline is **Wing it.** and the brand background is `#2b3a78` (the page, theme colour and icons).

```sh
npm run dev          # in another terminal: the social card is a picture of the game
npm run artwork      # needs Playwright's headless Chromium (CHROME_BIN to point elsewhere) and ImageMagick
npm run startup      # the iOS launch images, which need Pillow and aren't committed: the workflow makes them
```

- **Logo:** `public/assets/ui/logo.webp`, drawn from `src/ui/logo.ts`. The first game's sign, with its plane, a 2 and one of the cones. If its shape changes, change `.logo`'s `aspect-ratio` in `index.html` too.
- **Lettering:** `brand/lettering.webp`, the logo without its tagline, for games.trovster.com.
- **Artwork:** `brand/artwork.webp` (2400 × 1200), the social card's scene without the logo or the dots, moved to the right to leave room for the logo. `scripts/dots.mjs` in games.trovster.com adds the dots.
- **App icons:** `favicon-32.png`, `apple-touch-icon.png` (180 × 180), `icon-192.png` and `icon-512.png` in `public/assets/ui/`, square and full-bleed, because iOS and Android round the corners themselves. The one for the browser tab leaves out the cone.
- **Social card:** `public/assets/img/og-image.jpg` (1200 × 630), the title screen without its buttons, over a race. `SCENE` in the script sets it up.
- **Launch images:** `public/assets/startup/`, the logo on the background colour, for every size of iPhone and iPad. `index.html` lists them.
