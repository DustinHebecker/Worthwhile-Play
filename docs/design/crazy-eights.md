# Mau-Mau (`crazy-eights`) — design

Status: preview. ADRs: 0015, 0016, 0025. Owner (2026-12-31): "1-2 andere kartenspiele, wo das gerät immer weitergegeben wird und dann erst die
karten des spielers sichtbar werden". Everything below is our proposal.

## Rules as implemented
- 2 to 6 seats, 5, 6 or 7 cards each. The next round is begun by the next seat.
- Lay the same suit or rank as the top card. Drawing one is allowed even if something fits; the new card may be laid at once, no other one.
- The wishing card fits on everything (also on another one), except on a seven that waits to be answered. A wish holds until it is followed.
- The first card on the pile is an ordinary one if there is any; if not, it asks nothing of anybody.
- Whoever takes cards for a seven has had their turn.
- First without cards wins the round, whatever the last card was. No points, no list of losers.
- Empty pack: the pile is shuffled again, 12 times at most. If then nobody can draw or lay in a whole lap, the round ends and the fewest cards win.
  This guarantees an end; in 3 200 simulated rounds of computers the pile was turned over 3 times at most.

## Options ("House rules", folded in)
| Option | Values (default first) |
| --- | --- |
| Special cards (draw two / skip / wish) | 7-8-J, 7-A-J, 2-8-J (Pesten), 2-Q-8 (Crazy Eights), 2-J-8 (8 américain), 2-4-A (Makao), 2-J-7 (One Card); default by language |
| Draw card | passed on with another one, at once, off |
| Skip | on, off |
| Cards at the start | 5, 6, 7 |
| Pack | 32 with 7-8-J, else 52. 32 only when 5 cards stay to draw from and the special cards are in it |
| Say "Mau" on the device | off: the table hears it, the screen tells everybody. On: a button before the last but one card; forgotten costs one card |

Left out, because not cheap: direction change, "seven again", a wished rank (jack in Makao), penalties in points, jokers.

## Decisions
- **Handover first, table below it.** Only what lies openly is there. "I am Anna" opens the hand, one tap lays a card: two presses (a wish needs one more).
- **Nothing fits**: the card is drawn on opening and lies there as new, "Hide my cards" ends the turn. Two presses.
- **No choice, no handover**: whoever is skipped, or takes two while passing on is off, is not handed the device. When an eight brings the same
  person back, the hand stays open.
- The open hand is never in the save, only in the view. Pause, page in the background, reload and coming back lead to the handover.
- The second tap of a double tap neither lays a card after "I am Anna" nor opens the next hand after a card (click count of the browser, no timer).
- One person against computers keeps the hand open all the time. All computer moves are done at once and listed; nothing runs on a clock.
- An evening is a chain of rounds in the game ("Another round"); only "Stop here" reports the end to the host.
- Computers sit after the people. The editor of `@wp/party` knows only people; a computer between two of them would need support there.

## Computer players
They get `seenBy`: own hand, what fits, number of cards of the next player. Tested: with all hidden cards dealt otherwise they do the same.
Measured (2 000 rounds each, one player against easy ones): normal wins 54–57 % with two (even: 50 %, by special cards) and 29 % with four (even: 25 %).
There is no "hard": one that remembered who lacks which suit won 48–51 % against normal with two players and 24–26 % with four; one that played every
move to the end 16 times with guessed hands won 51 % and 21–22 % (400 rounds, ±2.5 points). The game is mostly luck, and the level says so.

## For the next card game on one device
Reuse (all in `packages/games/crazy-eights`; `card-bluff` in #241 follows the same pattern):
- **View state apart from game state** (`src/view.ts`): whether a hand is open lives only in the view, never in the save. `pause`, `restore` and every
  move to another seat go through one place (`go`, `close`), which also tells the live region only what everybody may know.
- **Handover with the table**: `createHandover`, and below it one function that draws what lies openly. It is given the news for a seat, never a hand.
- **Hand on a phone**: `renderHand` wraps by itself (15 cards at 360 px: three rows). Pile and wish stand directly above the hand; below it they were
  off the screen with a large hand. The first card that fits gets the focus.
- **Double taps**: one capturing click listener drops clicks with `detail > 1` on cards and "I am …". Without it the second tap can lay a card or open
  the next person's hand, because the page under the finger has changed.
- **Privacy test** (`test/view.test.ts`, `expectPrivate`): play whole rounds by pressing buttons and search the HTML for the name of every hidden card.
- **Texts**: names and ranks before a colon, numbers after it; no sentence then depends on gender, case or plural.
- **e2e**: poll for the page width, `renderHand` finds its rows only just before the first paint.

Tried and dropped:
- A stronger computer level, twice (see above).
- A "how to play" of our own: the host's page shows `rules` already.
- A press to draw when nothing fits: one press more for every useless turn.
- The host's "Another round" for the next round: the game cannot tell it from "New game", so the button is in the game.

## Names and languages
de Mau-Mau, en Crazy Eights, nl Pesten, fr 8 américain, es Ocho loco, pt Mau-mau, it Mau Mau, pl Makao, ru/uk Мау-мау, tr Pis Yedili, ko 원카드,
ja アメリカンページワン, zh 疯狂八点, ar الثمانية المجنونة, hi क्रेज़ी एट्स.
Written by a language model, read by no native speaker. Sure: de, en. Fairly sure: nl, fr, es, pt, it, pl, ru, uk. Less sure: ko, ja, zh, tr (terms known,
tone unchecked). Unsure: ar and hi, where the title is only a translation or transcription and the game may have another name.
The default special cards per language come from general knowledge, not from a source we checked; for tr, it, ru and uk 7-8-J is a guess.

## Open questions
- Should "7: take two" let the player lay a card after taking them, as some families do?
- Is "Mau" on the device wanted as the default?
