# emberline-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/sriwedari577/emberline-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/sriwedari577/emberline-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Turn-based grid battles: outrange · outflank · hold the ford.

Five heroes — Blade, Archer, Mage, Rider and Cleric — face the Ashen Company
across three maps (Ford of Cinders, Bannerfall Ruins, The Ember Throne).
Units act in initiative turn order with 2 action points each. Forest cover
cuts hit chance, high ground and a rider's charge hit harder, forts heal
whoever holds them, and every attack shows a damage / hit / counterattack
preview before you commit. Each class has a special: Cleave, Piercing Shot,
Ember Nova, Trample and Radiant Mend.

## Play

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Keyboard + mouse: arrows/WASD move the cursor, Enter confirms, F special,
U undo move, Space end turn, H help, M mute, R restart. Click a blue tile to
move and a red-bracketed enemy to attack.

Static files under `game/`, no build step, no network, no external assets —
all art is canvas vector drawing and all sound is synthesized WebAudio.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory
and writes `dossier.json` via `buildDossier` from `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
