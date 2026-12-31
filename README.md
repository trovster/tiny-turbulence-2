![Tiny Turbulence 2: Wing it. A little red plane banks hard round a giant striped cone trailing red smoke, with the others right behind it.](public/assets/img/og-image.jpg)

# Tiny Turbulence 2

> **Wing it.**

[![Play Tiny Turbulence 2](play-the-game.svg)](https://tiny-turbulence-2.games.trovster.com)
<br>
[Find out more](https://games.trovster.com/tiny-turbulence-2/)

The little red plane from [Tiny Turbulence](https://github.com/trovster/tiny-turbulence) has handed in its parcels and gone racing. Six planes take off from one short grass strip, and fly round giant windsocks that are standing on the wrong end. Nobody has to land.

- **Red on your left, blue on your right.** The cones, their smoke and the balloons all agree, and the smoke streams the way you should be going.
- **Shave past the cones.** The closer you get, the more boost you earn. Fly into one and it takes some back. Go round the wrong side of one in a bend and it takes a lot.
- **Keep out from behind other planes.** The air back there is rough and slow, and worst of all behind the airliner. Pull out to one side to pass.
- **Stay between the balloons.** The wind goes round the course with you. Outside the cones it's against you, and blows you back in.
- **Sound the horn.** It won't win you the race, but the sheep below run for it.

There are four planes, each in eight colours with any number from 00 to 99.

| Plane | |
| --- | --- |
| Airmail | The red one from the first game. Good at everything, and very light without its parcels |
| Two for One | A biplane. The quickest away and the tightest turns, but the slowest flat out |
| Noise Complaint | A fighter jet. The fastest, and the widest turns |
| Seat 34B | A passenger plane. Slow to get going, hard to push around, and horrible to fly behind |

And six courses. Finish in the top three to open the next.

| Course | |
| --- | --- |
| Hedge End | Wide bends round the village, in the morning |
| Much Flapping | Over the lakes, and through the geese |
| Little Drifting | A figure of eight among the hot air balloons, at sunset |
| Windy Bottom | Along the valley in the rain, with a tornado crossing it |
| Great Stalling | Square corners over the town in the dark, past an airship |
| Nether Climbing | Between the mountains in the snow. Give way to the sleigh |

Rivals come in Polite, Pushy and Rude. There's a star for beating each, and beating the rude ones earns all three.

## Controls

| | Keyboard | Touch |
| --- | --- | --- |
| Steer | ← → or A D | Pads, bottom left (or a thumbstick, in the pause menu) |
| Power / slow down | ↑ ↓ or W S | Pads, bottom right |
| Slow down | Space | Slow pad |
| Boost | B | Pad, bottom right |
| Horn | H | Tap the ground |
| Back to the middle of the course | R | Button |
| Pause / mute | P or Escape / M | Buttons |

Planes take off, hold their height and straighten up by themselves. It plays on iPhones, iPads and desktops, and works offline once it has loaded.

## Development

Use Node 24 (`.nvmrc`).

```sh
npm ci
npm run dev          # http://localhost:5173/
npm test             # a race on every course, taking off, the wind, the cones, turbulence, the sheep, and that nothing flickers
npm run build        # type check and production build
node tests/play.mjs  # the computer races every plane on every course and reports the times (add a number for one course)
```

`?unlock` opens every course, `?course=3` starts one, `&manners=1` to `3` picks the rivals, and `?touch=1` shows the touch controls on a desktop.

Three.js, TypeScript and Vite; every model is built in code. The simulation in `src/game/` draws nothing, so the tests can run whole races:

- `Courses.ts` is where to add a course: its corners, hazards, countryside, weather and laps. `Course.ts` puts the cones and balloons round it.
- `Plane.ts` has the four planes and how they fly, take off, boost and get blown about.
- `Track.ts` turns corners into a course and finds the quickest line, `Driver.ts` follows it, and `Race.ts` has the rivals and the rules. They started out in [Tiny Tarmac: Open Wheels](https://github.com/trovster/tiny-tarmac-open-wheels), by way of [Tiny Tide 2](https://github.com/trovster/tiny-tide-2).
- `Sheep.ts` has the sheep, who don't take part.
- `src/view/` draws it all: `Models.ts` the planes, `Marks.ts` the cones, smoke, balloons and wind, `World.ts` the countryside and `Hangar.ts` the hangar.

A push to `main` tests, builds and deploys the game to GitHub Pages. See `docs/artwork.md` to draw the icons, logo and social card again.

## Credits

[Barlow](https://github.com/jpt/barlow) (SIL Open Font License) and [Hugeicons](https://hugeicons.com) (MIT License).
