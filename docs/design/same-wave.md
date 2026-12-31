# Somewhere in Between (`same-wave`): design

Status: preview, not registered yet (2026-12-31). Package `packages/games/same-wave`. Binding: ADR 0025 (one device together), 0002, 0011, 0015.
Owner (2026-12-31): "kleine familienfreundliche multiplayer spiele … primär auf nicht permanenten input ausgelegt". The rest is our proposal.

## How it plays
2 to 12 people, all together. A rope hangs between two posts, each with a sign: *cold* … *hot*. A bird sits somewhere on it.
1. **Set-up**: names, how often everybody has a turn (1, 2, 3; once by default), which opposites (all by default; an easy set, also for children). When the names are known: "Start", then "I am Anna".
2. **Look**: only while Anna holds the button she sees the signs and the bird, and thinks of one thing that belongs exactly there. Once in a turn she may take other opposites.
3. **Talk**: the device lies in the middle. Anybody slides the flag along the rope. "Uncover" asks once whether all agree; moving the flag takes the question back.
4. **Uncovered**: the bird appears above the flag, the distance in words, and who is next.
5. **End**: one friendly sentence and "Close: 3 of 4". No ranking, no table. "Another round" is one press.

## Rules in numbers
- A place is a whole share of the rope, 0 to 100, from the end where reading begins, so it means the same in Arabic.
- The bird sits at 5 to 95, evenly, drawn from the seed. The flag starts in the middle.
- Up to 7 away: "very close"; up to 18: "in the neighbourhood"; both count as close. Else "somewhere else".
- A scale that was dealt on this device (preference `recent`) comes again only when all of the chosen kind have been there, then one of the half that was there longest ago.

## Content
84 scales in each of the 16 languages (`src/content/<locale>.ts`, one chunk each): 32 easy, 28 everyday life and opinions, 24 odd ones. A save keeps the id of the scale (`src/scales.ts`).
- People can disagree about it with a smile, and one named thing can lie anywhere between the ends.
- Both ends are short and stand alone, as on a sign. Texts of the game quote them, so they need no inflection. Slavic languages use the neuter ("something cold").
- The same idea in every language, but own words; where an idea does not travel it changes (Arabic has "first day of work" and "day off" for Monday and Sunday).
- No politics, religion, bodies, origin, brands or living persons.
- A new scale needs its id in `scales.ts`; the compiler then asks for it in all languages. The longest ends must fit the covered face on a phone (checked by hand in a browser for all 84 in 16 languages).

## Decisions
- **Own look**: a clothes line with bird and flag instead of a dial with zones. The bird is above the rope and the flag below it, so they never hide each other and differ in shape, not only in colour.
- **The flag is a real slider** (`input type=range`) under a drawing: arrow keys, page keys, reading direction and screen readers come with it. Its thumb is as high as the picture.
- **Secret**: signs and bird are made only while held. A test compares the whole page for two different places of the bird on every screen before the uncovering: it must be the same page.
- The covered face is as high as the open one, so the button stays under the finger.
- **Another round** comes from the host's finished screen; the game shows its own button only for an end that was loaded from a save. "Change settings" leads to the set-up: the game sees that by the host's pause without the page being hidden.
- The names stand beside the start button, which stays in reach on a phone, where the page header pushes the list out of sight.

## Open questions
- Are 7 and 18 generous enough for a family? To be tried at a table.
- Should the one who knows be allowed a second look while the others talk? Now: no.
- With 12 people one round is 12 turns. Is a way to end early wanted, besides "New game"?
- The texts were not read by native speakers.
