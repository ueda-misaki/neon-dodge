# 霓弾 NEON DODGE

A neon bullet-dodge survival arcade game for browser. GitHub Pages,
mobile-first, one-thumb play.

## Core gameplay
- Canvas game. You are a small glowing ship/orb at the bottom area; dodge
  patterned neon bullets falling/flowing from emitters; survive and score.
- Controls: drag to move (touch + mouse), ship follows finger with offset so
  the finger doesn't hide the ship. Keyboard arrows/WASD on desktop.
- Graze system: near-miss bullets build a Graze counter and multiplier —
  risky play scores more. Hitbox is small (centre core), shown clearly.
- 3 lives; brief invincibility + screen flash on hit; game over screen with
  score, best score (localStorage), restart button.
- Difficulty ramps over 90 seconds through named phases with different
  bullet patterns (rain, spiral, fan/wave, cross). Phase banner text.
- FEVER: graze meter fills → 10s FEVER, bullets slow slightly, score ×3,
  screen hue shifts, synth arpeggio intensifies.
- Sound: WebAudio procedural — soft BGM arpeggio loop, graze tick, hit thud,
  FEVER jingle. Mute toggle. No external files.
- Pause on visibility change / P button. FPS-friendly: object pooling for
  bullets, cap bullet count.
- Japanese UI with small English subtitles, neon-on-black aesthetic.

## Tech (common)
- Vite + vanilla TypeScript, build to `docs/`, relative paths only,
  boot-error overlay, no runtime network, 390px responsive, README.
- Codex: do NOT commit or push. `npm run build` until clean.
- Optional: ONE imagegen hero/og image (neon arcade abstract, no people);
  on failure report exact error and continue.

## Acceptance
- [ ] Build passes; game starts, drag movement feels responsive
- [ ] Graze, lives, phases, FEVER all demonstrably work
- [ ] Game over → restart loop works; best score persists
- [ ] No runaway bullet count after 3 minutes of play (pooling works)
