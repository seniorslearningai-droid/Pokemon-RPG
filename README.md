# Wildfold

An original 3D creature card RPG that runs in the browser. Choose a first partner, explore six areas, catch and battle creatures with cards, finish each area's challenges, beat its leader and climb to the Crown.

**To play:** open `index.html` in a browser. There is nothing to install. Your progress saves on that device and browser.

## How it works
- Your deck is built from your team: up to 3 creatures each add their own move cards, plus up to 6 trainer cards.
- You get 3 energy a turn. The foe's next move is always shown.
- Playing a teammate's card swaps them in (first swap each turn is free).
- Tire out a wild creature, then throw a charm to catch it. Catching one you already have raises its bond stars.
- Keys: `1` to `9` play a card, `E` ends the turn.

## Files
- `js/data.js`: creatures, cards, elements, areas and challenges
- `js/gl.js`: a small 3D engine (WebGL2, no libraries)
- `js/models.js`: the 49 creatures in 3D
- `js/stage.js`: battle arenas, island map and effects
- `js/art.js`: flat paper artwork, used if a browser has no 3D support
- `js/battle.js`: battle rules
- `js/game.js`: screens, saving and rewards
- `tests/sim.js`: battle balance check, run with `node tests/sim.js`
