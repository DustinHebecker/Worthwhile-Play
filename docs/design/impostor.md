# Who's Just Pretending? (`impostor`) — design note

Status: first version, `status: 'preview'` (2026-12-31). Binding: ADR 0025. Owner's words: "oder etwas wie imposter". German title: "Wer tut nur so?".

## How it plays
3 to 12 people, one device, needed at the start and, if wanted, for a secret vote.
1. **Setup**: names, the way, "whoever pretends is told the topic" (on), "two people at once" (offered from 7 people on). All of it is remembered.
2. **Dealing**: the device goes round; everybody holds to look.
3. **The table**: who begins, the rule, how many pretend. Everybody says one word or a short sentence, without the device.
4. **The vote**: by hand (on three, everybody points at somebody) or secretly on the device.
5. **Uncovering**: first who it was. That person may still guess the word aloud; then the word is uncovered. With two words there is nothing to guess, so both are uncovered at once.

| Way | The odd person sees | Knows about it |
|---|---|---|
| One has no word (default) | "You have no word", the topic if wanted | yes |
| One has a different word | a word that is close (guitar / violin) | no, nobody is told |

## Nobody may be recognised by the way they look
- Everybody has the same steps, the same buttons and the same box of a fixed size with three lines: a small one, a large one, a small one. A unit test compares the whole page of eight people with the names taken out; an e2e test compares the measured sizes.
- With two words the text says the same to all: "Somebody's word is different".
- Who begins is drawn from everybody, independently of who pretends. If the odd person never began, the first one would be cleared at once. A test checks the independence over 8000 seeds.
- The screen reader reads the box aloud. At a table with others that needs headphones; it cannot be solved in the game.

## Decisions
- **No points, no winner.** After a secret vote the counts are shown, nothing more. Nobody is called the loser.
- **Titles and texts say what the person does ("only pretends"), never what they are.** A noun such as impostor or Hochstapler accuses, and in most languages it needs a gender. Several languages also have an unwanted second meaning: Arabic "يتظاهر" means "pretends" and "demonstrates in the street", so the title there is "Who claims to know?".
- **The words stay as they were dealt** when the language changes during a round: half the table has them in mind already.
- **A place with roles is left out.** It is a different game (questions and answers instead of one word) and needs about 30 places with 8 roles each in 16 languages. It could become a third way later.

## Content
200 words in each of the 16 languages: 10 topics with 10 pairs. The two words of a pair are close and of one topic, so the same list serves both ways. Every word is concrete, known from about 8 years on, and appears once. No brands, no persons, no religion, no weapons, no alcohol.

Chosen for the language instead of translated, mostly food and play: 饺子/包子, おにぎり/すし, 김밥/떡볶이, समोसा/पकौड़ा, क्रिकेट/हॉकी, coxinha/pão de queijo, вареники/млинці, börek/gözleme. Words with two meanings are avoided or made clear, because the double meaning would give a false trail: no "spring" in English, "Türschloss" instead of "Schloss" in German, "연(하늘에 날리는)" in Korean.

Nothing repeats as long as there is a new word (a new pair in the second way); the ids are kept on the device.

## How sure the languages are
Written without a native reader. Sure: de, en. Good: nl, fr, es, it, pt (Brazilian). Fairly good: pl, ru, uk, ja, zh-Hans. Should be read by a native speaker before the preview badge goes: ko, tr, ar, hi. Occupations stand in the general (mostly masculine) form, because here a feminine one would be a clue about nothing and might mislead.

## Open questions
- Is "Wer tut nur so?" the title the owner likes? The id stays `impostor`.
- Should the topic be hidden by default for older groups? With it, pretending is much easier.
