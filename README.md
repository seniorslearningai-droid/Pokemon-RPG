# Wildfold

An original 3D creature card RPG that runs in the browser. Its creatures are called Foldlings. Turn over your first partner, walk around thirteen island worlds, catch and battle 104 Foldlings with cards, finish each area's challenges, then beat the leader inside its gym climb to the Crown and travel on to the stars and the valley of the dinosaurs, where a level 80 king waits. One island is half day and half night, with two gyms, and on the last one a harvest festival drums all day long.

**To play:** visit https://seniorslearningai-droid.github.io/Pokemon-RPG/ or open `index.html` in a browser. There is nothing to install. Your progress saves on that device and browser.

## Exploring
- You play as your lead Foldling. Walk with the arrow keys or WASD, or tap where you want to go, and hold Shift to run. On a phone, drag to walk and drag further to run. `E` talks and enters. `V` or the 1st person button switches to seeing through your Foldling's eyes.
- **Explore the wild** opens a jumping level of floating islands, new every time. Every world has its own course and twist, from crumbling caves and lifts to slippery ice, ghost lanterns and sinking lava stones. Run, double-jump (Space, or tap), bounce on mushrooms, turn over the four face-down cards to meet wild Foldlings, and reach the glowing gate for a prize.
- Three worlds lie beyond the Crown, and each changes how you jump: swim upward in Coral Deep, hop off sinking stones in Cinder Caldera, and leap wide gaps in low gravity on Starfall Isles.
- Wild Foldlings also hide in tall grass and are dealt as three face-down cards. Trainers duel you, and a giant boss guards a clearing in every area but Crown Summit.
- Finish all three challenges to open the gym. Beat the gym trainer, then the leader, and the bridge to the next area opens.
- Stars catch Foldlings. Dim Stars lie near the paths; Bright, Comet and Wonder Stars are harder to find and catch better. A Wonder Star never misses. New ones appear as you battle.
- Each world sets its own challenges. At the Festival Drums of Drumberry Fields you listen to a tune and play it back (keys `1` to `4`), and its gym leader carries Berry Tonics and War Drums into battle.
- Coins buy charms and trainer cards at the stall. Restart begins a new game.

## Battles
- Your deck is built from your team: up to 3 Foldlings each add their own move cards, plus up to 6 trainer cards. Duels against friends use no trainer cards.
- You get 3 energy a turn. The foe's next move is always shown.
- Playing a teammate's card swaps them in (first swap each turn is free).
- Tire out a wild Foldling, then throw a charm or star to catch it. If you beat it instead, a side bar lets you choose which one to offer. You get one throw: if the Foldling escapes, it runs away and you have to find another. Catching one you already have raises its bond stars.
- Keys: `1` to `9` play a card, `E` ends the turn. `F` switches full screen on or off anywhere.

## Files
- `js/data.js`: Foldlings, cards, elements, areas and challenges
- `js/gl.js`: a small 3D engine (WebGL2, no libraries)
- `js/players.js`: the list of who is playing now, with a picture of where they are
- `js/watch.js`: watching another player live (walking, wild levels and battles), also full screen
- `js/models.js`, `js/newcomers.js`, `js/voyagers.js`, `js/fossils.js` and `js/eclipse.js`: the 104 Foldlings in 3D
- `js/stage.js`: battle arenas, island map and effects
- `js/world.js`: the walkable areas, gyms, people and stars
- `js/wilds.js`: the jumping levels
- `js/art.js`: flat paper artwork, used if a browser has no 3D support
- `js/cards.js`: the pictures on the trainer cards
- `js/battle.js`: battle rules
- `js/game.js`: screens, saving and rewards
- `tests/sim.js`: battle balance check, run with `node tests/sim.js`
- `tests/names.js`: checks that no button action or function name is made twice, run with `node tests/names.js`
- `tests/items.js`: checks what every trainer card does, run with `node tests/items.js`
- `tests/leaderitems.js`: checks that gym leaders only use the trainer cards they carry, run with `node tests/leaderitems.js`
- `tests/wilds.js`: checks that hundreds of random jumping levels can be finished, run with `node tests/wilds.js`

## Releasing

Raise every `?v=` number in `index.html` by one with each release (`node tests/version.js` checks that they match). The game shows that number in the bottom right corner, and browsers fetch the new files.
