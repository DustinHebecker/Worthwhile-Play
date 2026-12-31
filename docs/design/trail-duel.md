# Loose Threads (`trail-duel`)

Everybody steers a thread that never stops and leaves a trail on a cloth, with gaps where it dives under. Whoever touches a trail or the edge is out of the round. One to four people at one screen, computer players on request (ADR 0025, `device: 'shared'`). Status: preview.

**Nobody has tried the steering with real hands yet.** Everything below about precision comes from simulated hands with assumed values. What only people can tell: whether four hands fit round a phone, whether thumbs drift, what children do, whether it is fun.

## Steering on a phone

The phone lies flat, people sit at its two short ends (3rd and 4th beside the 1st and 2nd). Places for thumbs lie beside the cloth, never on it.

| | Thumb down all the time | Fingers for 4 people | Straight on | Left/right can be mixed up |
|---|---|---|---|---|
| **Point the way** (chosen): the thread turns to where the thumb points | yes | 4 | yes | no: a direction on the screen is the same for everybody |
| **Left and right** (option): slide the thumb to one's own left or right | yes | 4 | yes | yes, when the thread comes towards oneself |
| Two halves: left half bends left, right half right | no | 4, or 8 with two thumbs | yes | yes |
| One button: hold bends one way, letting go the other | no | up to 4 | never, only by tapping | yes |

"Thumb down all the time" decides more than precision does: only then does lifting a finger mean "stop", as the game promises, and a finger the browser takes for its own gesture stops the round instead of losing it. With the two buttons a lifted finger is an ordinary move.

### Measured with simulated hands
`test/hands.ts`; repeat the first two with `pnpm vitest run packages/games/trail-duel/test/steering.slow.test.ts`. The same person for all ways: 0.2 s from seeing to moving (child 0.3 s), thumb wobble 3 px (child 5 px), moments of press and lift ± 0.04 s (child ± 0.07 s), 5° (child 8°) blur in the wanted direction. Only the hand differs. Deviation is from a winding path, in units; a thread is 1.7 wide. Gap: share of 600 tries through a gap of 4 (clear width), pace "calm".

| | Deviation adult / child | Gap of 4 adult / child | Gap of 6 adult / child | Gap of 4, adult, "fast" |
|---|---|---|---|---|
| Point the way | 0.81 / 1.70 | 91 % / 56 % | 100 % / 89 % | 75 % |
| Left and right | 0.66 / 1.51 | 96 % / 61 % | 100 % / 91 % | 84 % |
| Two halves | 0.89 / 2.34 | 82 % / 36 % | 99 % / 73 % | 43 % |
| One button | 1.19 / 2.44 | 78 % / 41 % | 99 % / 77 % | 31 % |

**How often the steering decides.** Four equally good simulated people, 50 rounds each (about 150 threads out). Whenever one is out, the last second is played again with the same eyes and the same delay but an exact hand; "steering" means that this hand would have lived. In the second column each hand mixes up left and right in 15 % of its new bends while the thread comes towards it: an assumption, not a measurement.

| | Steering decided, adult / child | with mixing up |
|---|---|---|
| Point the way | 58 % / 64 % | the same |
| Left and right | 56 % / 62 % | 79 % / 75 % |
| Two halves | 82 % / 82 % | 80 % / 83 % |
| One button | 52 % / 64 % | 81 % / 75 % |

How to read it: about 150 cases give ± 4 percentage points (one standard error), so the first two and the button are alike in the first column. The measure itself was checked: an exact hand is blamed in 0 % of its own cases. The slider is the more precise one by a little; pointing is ahead only if people do mix up left and right. That is a judgement about people round a table, so the slider stays as an option.

**Decision:** "Point the way" is the default, "Left and right" can be chosen before the start. The gaps of the game are 6 to 8 wide because of the "gap of 6" column. If real hands disagree, the default is one word in `DEFAULT_CHOICE`.

### Room on the screen
From `layout.ts`, full screen, CSS pixels:

| Screen | People | Cloth | Share of the screen | One place | Thread |
|---|---|---|---|---|---|
| 360 × 740 (740 × 360 is the same, turned) | 1 | 348 × 589 | 77 % | 306 × 118 | 6.5 |
| | 2 | 348 × 487 | 64 % | 306 × 118 | 5.9 |
| | 4 | 348 × 487 | 64 % | 153 × 118 | 5.9 |
| 412 × 915 | 4 | 400 × 608 | 65 % | 179 × 146 | 7.1 |
| 810 × 1080 | 4 | 716 × 722 | 59 % | 378 × 173 | 10.3 |

An iPhone has no full screen for pages: the table covers the page, but the bars of the browser stay and the cloth is shorter.

### Browsers and fingers
- A lost thumb may come back within 0.3 s, meanwhile its thread goes straight on. After that everything stops, and it starts again only when all are there, with three beats.
- That can be used to get time to think. Accepted: it is a game at one table.
- The middle of the ring is where the thumb comes down and follows it, so nobody has to look at it.
- A screen that tells fewer fingers apart than there are people is announced in the menu (`navigator.maxTouchPoints`; some devices report wrong numbers).
- The picture is held as it is while in full screen. `@wp/scene3d/fullscreen` holds it across instead, which is why the game has its own small copy; a shared one with a choice would be better.

## The game
- **Field.** The same area on every device (14 000 square units), shape 1 : 1 to 1 : 1.7, chosen from the screen at the start and kept in the save. On another screen it is scaled, and turned if need be; it never gets easier or harder.
- **Steps.** 60 per second, whole numbers only, random numbers from the seed. A slow device makes the threads slower, not blind.
- **Touching.** Trails are straight pieces with round ends, heads are discs of the same width, and just that is drawn. The whole way of a step is tested (property test with up to 9000 units per second); the head then stops where the discs touch. A gap lets through exactly what fits between its round ends (property test). Two that meet are both out.
- **Why was I out?** A ring at the place that was touched, the reason in words at the person's own place, turned towards them; after the round the cloth stays free for 1.4 s before the points appear.
- **Points.** Everybody still running gets one for each that is out. Short game: 4 per opponent, long: 10, or just for fun. No table over time, nobody is called a loser. When only computers are left the round ends.
- **Length.** Among computers a round lasts 23 to 36 s (medians, by skill and number) at "calm", 11 to 28 s at "lively", 6 to 21 s at "fast". The wished 20 to 60 s hold for "calm", the default.
- **Colours and signs.** Circle, square, triangle, star; threads plain, dotted, dashed, barred. In a gap the head is hollow.
- **Keys** for people without a touch screen: A/D, arrows, J/L, V/N. Many keyboards lose keys when four people press at once; two are safe.
- **Computers** decide only what a person could: no decision takes effect sooner than 0.22 s after the look at the cloth (`gentle` 0.35 s), bends and pace are everybody's, and they expect others to go straight on.
- **Extras** (faster, thinner, eraser) are not built: first real people should say whether the plain game is fun.
