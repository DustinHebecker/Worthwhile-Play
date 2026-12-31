# Schummeln (`card-bluff`) — design

Status: preview. ADRs: 0015, 0016, 0025. Owner (2026-12-31): "1-2 andere kartenspiele, wo das gerät immer weitergegeben wird und dann erst die
karten des spielers sichtbar werden". Everything below is our proposal.

## Rules as implemented
- 3 to 6 people, no computer players. All 32 or 52 cards are dealt; the first seats may have one more. The next round is begun by the next seat.
- In turn: one to four cards face down with a claim ("2 × queen"). Passing is not possible.
- Until the next cards are laid, everybody but the one who claimed may doubt. The last cards are turned over in front of all. True: the doubter takes
  the pile. Not true: whoever laid them takes it. Only the last claim can be doubted; the other cards of the pile stay unknown.
- Whoever has laid the last cards wins once all believe it, or when a doubt was wrong. If all believe it, nobody learns whether it was true.
- After 6, 12 or 30 doubts the round ends at the latest and the fewest cards win (several can). Between two doubts every turn takes a card out of the
  hands, so every round ends (tested). Without this limit simulated rounds often went on past 60 doubts.

## Options ("House rules", folded in)
| Option | Values |
| --- | --- |
| What has to be claimed | the same rank until somebody doubts, then whoever was right begins with any rank (default); or the next higher rank every turn, the order round the table never changes (default in en, ja, it, pt) |
| Pack | 32 (default), 52 |
| Doubts at the latest | 6, 12 (default), 30 |

Left out: laying down four of a kind, jokers, only the next player may doubt.

## Doubting with one device
- After every move the device lies open on the table: the claim in large letters, face-down cards, "I doubt it!", and below it the handover to the next one.
- To doubt, one **calls out**. Whoever is nearest presses, then says who called first. The table decides that, not the speed of a finger. The second
  press also catches a wrong tap, because a doubt cannot be taken back.
- The next player may already have the hand open. "Stop! This is doubted" is there too: the hand goes first, then the names come. So the time to doubt
  ends as at a real table, when the next cards lie, and nobody can cut it short by grabbing the device.
- With real cards everybody can look at their hand before doubting. "Look at my cards again" allows that through a handover. It needs passing the device,
  so the next player has a small advantage: they see their hand anyway.
- No clock anywhere.

## Handover
- Secrets are in the page only while the right person has the hand open: tested in whole rounds with 3 and 6 people, at every step.
- "I am Ben" opens the hand. Cards of the rank that has to be claimed are chosen already: an honest turn is "I am Ben", "Lay". A bluff, or the first
  claim of a new pile, needs the cards to be chosen, so at least one press more.
- What is open is never saved. Reload, pause and coming back lead to the open table.
- The second tap of a double tap does nothing during play, so it can neither lay cards nor open the next hand.
- Nobody is called a liar or loser for longer than one screen; no points. "Another round" is one press.

## Names and languages
de Schummeln, en Cheat, nl Liegen, fr Menteur, es Mentiroso, pt Desconfio, it Dubito, pl Oszust, ru Верю — не верю, uk Вірю — не вірю, tr Blöf, ko 다우트,
ja ダウト, zh 吹牛, ar كذّاب, hi ब्लफ़.
Written by a language model, read by no native speaker. Sure: de, en. Fairly sure: fr, es, it, pt, nl, ru, uk, pl, and the title in ja, ko and zh. Less sure:
the other texts in ja, ko and zh, and tr. Unsure: ar and hi, title included. Which way of claiming is usual where is general knowledge, not checked.

## Open questions
- Is 12 doubts the right length for a family? Only simulated players have tried it.
- Should whoever was right begin, or whoever comes next?
