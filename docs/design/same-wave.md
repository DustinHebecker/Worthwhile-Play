# Somewhere in Between (`same-wave`) — design note

Status: first version, `status: 'preview'` (2026-12-31). Binding: ADR 0025. Task of the orchestrator: one person sees where on a scale a hidden mark lies and names one thing; the others agree on a place. German title: "Irgendwo dazwischen".

## How it plays
2 to 12 people, one device that is handed on. Each person has one turn, or two if wanted.
1. **Look**: the person whose turn it is holds to see two opposites and the mark between them. "Other opposites" deals new ones.
2. **Name one thing** out loud that belongs exactly there. Nothing is typed.
3. **Agree**: the others move the place with the slider, the arrow buttons or the keyboard. The person may look again, through the handover.
4. **Uncover**: words for how close it was, both places, and a question to the person: "What did you have in mind?"
5. After the last turn a look back at all turns, then the end.

## Decisions
- **Together, without points.** Four steps in words (exactly, very close, not far off, a good way apart), the same on both sides. No sum and no comparison of people, because a turn that went far apart often gives the best talk.
- **Own name and look.** The kind of game is known from a boxed one with a dial. Here there is no dial, no wheel and no coloured target zones, but a row of 21 slats like a garden fence: the slats round the mark are taller. No title in any language uses "wave" or "wavelength"; the id is internal.
- **Height, pattern and words, not only colour**: the mark is the tallest slat with a tag, the chosen place is hatched with a tag. For screen readers both are said as "7 of 21, counted from “cold”".
- **21 places**: enough for "a bit further", few enough for a phone (about 14 px each at 360 px). Because that is too narrow for a finger, there are arrow buttons below the slider.
- **The mark is drawn evenly over all places**, the ends included. The place starts in the middle.
- **Right to left**: the first opposite stands where the writing begins, and slats, slider and arrows follow.
- The words of a turn are in the save, so it stays the same when the language changes.

## Content
80 scales in each of the 16 languages. The first 40 are simple (cold/hot, no legs/very many legs) and make the pool for children; the others need an opinion (soon forgotten/unforgettable, a snack/a feast). The number of a scale means the same in every language.

Rules: both ends must allow many answers from about 8 years on; nothing about people's looks, body, origin, belief or money; nothing where one side is an insult. In languages with gender the ends stand in the neutral or the general form, so that they do not give away what kind of word is meant. Where a language has one word for two of our opposites, it was changed: Turkish "evde beslemesi zor/harika" for pets, Hindi "कम लंबा/बहुत लंबा" for length.

Checked in the real page at 360 px: all 80 scales in all 16 languages fit in at most three lines, and no word is cut (Japanese breaks between phrases where the browser can).

## How sure the languages are
Written without a native reader. Sure: de, en. Good: nl, fr, es, it, pt (Brazilian). Fairly good: pl, ru, uk, ja, zh-Hans. Should be read by a native speaker before the preview badge goes: ko, tr, ar, hi. In Korean the ends stand as modifiers ("차가운"), which is short but may read unfinished.

## Open questions
- With 12 people and two turns each a game takes long. It can be closed and continued at any time; is a choice "only so many turns" wanted?
- Should the person who names something be able to type it, so that the look back shows it? It would cost time and a keyboard in every turn; left out for now.
