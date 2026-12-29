# Lantern Keeper (working title)

An original retro action game for phone and computer browsers. First playable version, 29 December 2026. It follows the owner's feedback on the first test game, Rooftop Messenger: too easy, boring, no reason to continue.

This branch is separate from the Ohtani chart app in the same repository. It uses none of its code, data or sign-in. **Do not merge it into `main`.**

- Play: open `app/index.html`, or the Cloudflare Pages preview of this branch.
- Test: `node --test tests/*.test.js`. Difficulty report with robot players: `node tests/bot.js 60`

## Playbook (last updated 2026-12-29)

- **Goal:** after losing, players press "Again" without being asked. The owner tests first, then 10 people.
- **Rules:** original characters, art, music and levels only. A country theme changes looks, words and music, never the rules. No accounts, payments, ads or tracking in this version; progress stays in the player's own browser. No blood. Shop signs use ordinary words, no real brands.
- **Output:** one area of eight streets with a boss, 13 powers, 4 enemy types and stronger versions, 4 heroes, 5 permanent upgrades, 3 secrets, harder nights, two countries, four languages.
- **Toolbox:** GitHub branch `lantern-keeper`; Cloudflare Pages publishes each push. No build step.
- **Proof:** automatic tests plus the owner's test on a real phone. Known answers: a clumsy robot never wins; an average robot wins less than 30%; upgrades raise its chance by at least 15 points.
- **Open questions (UNCONFIRMED):** final name, difficulty for real people, local check of the Azerbaijani, Turkish and Russian texts, anonymous counter before sharing with 10 people.

## Where things are

| File | What it holds |
|---|---|
| `app/sim.js` | Rules, enemies, powers, prices. No drawing |
| `app/themes/az.js`, `tr.js` | One file per country |
| `app/text.js` | Words in four languages |
| `app/art.js` | All pictures, drawn by code |
| `app/game.js`, `sound.js` | Screens, controls, effects, sound |

Fonts: Handjet and Tiny5, SIL Open Font License (see `app/fonts`).
