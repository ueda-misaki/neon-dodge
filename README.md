# 霓弾 NEON DODGE

A mobile-first neon bullet-dodge survival game. Dodge the bullets and skim their edges to build your score. Only the bright center of the ship takes damage.

## Play

- Drag with a finger or mouse. The ship appears above your finger on touchscreens.
- Use the arrow keys or WASD on a keyboard. Press **P** or use the pause button to pause or resume. Switching away from the page pauses the game.
- You start with three lives. Grazing builds a score multiplier, and a hit resets that multiplier. Twelve grazes charge ten seconds of FEVER, which slows bullets and triples your scoring rate.
- Bullet patterns change as you survive, reaching the final phase at 90 seconds. After game over, select **再挑戦 / RESTART** to try again. The best score is saved in this browser.
- Use **消音 / MUTE** to toggle the procedural soundtrack and effects.
- Use **画面揺れ / SCREEN SHAKE** to toggle the brief shake on hits. It starts enabled and your preference is saved in this browser.

## v1.1

- **渦・VORTEX** starts at 78 seconds. It fires two spiral arms that rotate faster as the phase progresses. VORTEX also joins the final phase's rotation at 90 seconds.
- Losing the last life slows the arena to 0.35× speed for half a second before the game-over panel appears.
- Generated title artwork doubles as the social preview. The original is in `asset-originals/`, and Vite copies the optimized JPEG from `public/` into `docs/`.

## Run locally

```sh
npm ci
npm run dev
```

Run `npm run build` to generate the static game in `docs/`, or `npm run preview` to serve that build locally. The output uses relative asset paths for GitHub Pages. Configure Pages to serve the `/docs` folder from the publishing branch. The game makes no external network requests.

See [DESIGN.md](DESIGN.md) for the v1 specification.
