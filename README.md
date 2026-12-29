# Rooftop Messenger (working title)

An original retro running game for phone and computer browsers. First playable test version, 29 December 2026.

This branch is separate from the Ohtani chart app in the same repository. It uses none of its code, data or sign-in. **Do not merge it into `main`.**

- Play: open `app/index.html`, or the Cloudflare Pages preview of this branch.
- Test: `node --test tests/*.test.js`

## Playbook (last updated 2026-12-29)

- **Goal:** find out if the game is fun enough that people restart without being asked. The owner tests first, then 10 people.
- **Rules:** original characters, art, music and levels only. A country theme changes looks, words and music, never the rules or the level. No accounts, payments, ads or tracking in this version. Shop signs use ordinary words, no real brands.
- **Output:** one level of about 1.5 minutes, two countries (Azerbaijan, Türkiye), four languages (EN, AZ, TR, RU), a "beat my time" link.
- **Toolbox:** GitHub branch `rooftop-messenger`; Cloudflare Pages publishes each push. No build step.
- **Proof:** automatic tests plus the owner's test on a real phone. Known answer: a player who does nothing must lose before 20% of the way; a careful robot player must finish with no falls.
- **Open questions (UNCONFIRMED):** final name, main hero, local check of the Azerbaijani, Turkish and Russian texts, anonymous counter before sharing with 10 people.

## Where things are

| File | What it holds |
|---|---|
| `app/sim.js` | Rules, jumping, wind, level building. No drawing |
| `app/themes/az.js`, `tr.js` | One file per country |
| `app/text.js` | Words in four languages |
| `app/game.js`, `sound.js` | Drawing, controls, screens, sound |

To add a country, copy a theme file, change its contents, add a script line and a button in `index.html`.

Fonts: Handjet and Tiny5, SIL Open Font License (see `app/fonts`).
