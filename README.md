# TIDEWARDENS — Lanterns Against the Living Fog

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/sidodadi-dev/turn-based-tactics-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/sidodadi-dev/turn-based-tactics-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Bounty: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

A complete original turn-based tactics game for desktop Chrome. The tide-wardens
of a lighthouse archipelago hold their lanterns against a fog that learned to
hunt. Every three rounds the tide rises and the map itself changes sides.

## Depth, in honest numbers

- **10 warden classes** (the Tide Witch is recruited in chapter 3), each
  with its own silhouette, movement and role
- **30 abilities** (3 per class) that combine: mark + volley, oil + ignite,
  net + anchor slam, shield + counter-stance, storm-call + lightning rod
- **18 weapons (2 choices per class) and 12 traits** chosen per warden
  before battle — 10 × 2 × 12 = 240 loadout combinations, shown in the codex
- **12 fog creatures + 3 bosses**, each with a behaviour the AI really uses
  (pack hunters flank, bell-wraiths stun, jellies poison, brutes shove)
- **6 campaign chapters** with different objectives: rout, defend the beacon,
  seize the tide-gate, escort the lantern cart, survive the fog tide, and
  silence the Ninth Bell
- **10 terrain types** that change the plan: pine cover, high rock, shallow
  and deep water, mud, bridges, walls, lantern-light, sand and grass
- Status effects (burn, poison, stun, shield, slow, marked, regeneration),
  damage previews with hit chance and the exact reason a shot may miss,
  enemy AI that moves and strikes, XP and levels between chapters, recruits,
  three difficulties, undo-move, a battle log, and synthesized sound.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
Click a warden, click a blue tile to move, then pick an ability and a target —
the forecast panel shows damage, hit chance, crit and counter-attack before
you commit. `U` undoes a move, `Space` ends the turn, `Esc` cancels.
The in-game tutorial on the title screen explains the rest.

## Layout

- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes the dossier with the kit's `buildDossier`.
- `game/` — the static, offline game. `game/src/` holds one module per job:
  unit/ability data, campaign maps, pathfinding, combat rules, enemy AI,
  board rendering, unit rendering, UI panels, synthesized audio, controller.
- `screenshots/` — four real renders of the running game.
