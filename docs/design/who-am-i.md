# Who am I? (`who-am-i`) — design note

Status: first version, `status: 'preview'` (2026-12-31). Binding: ADR 0025. Owner's words: "jeder erhält ohne dass es die anderen sehen den namen einer bekannten persönlichkeit oder einen charakter zugewiesen und die anderen müssen raten wer die person ist und erhalten nur Ja/nein antworten".

## How it plays
2 to 12 people, one device, needed at the start only.
1. **Setup**: names (kept for all games), the way, the kinds of figures, "only well-known ones". All of it is remembered, so the next round is "Another round" and "Start".
2. **Dealing**: the device goes round. Handover, hold to look, a hint if wanted, "Another figure" if wanted, done.
3. **The table**: one calm screen with the rule in large type and the names. Names can be ticked as guessed; ticking uncovers nothing. "Look again" leads through the handover.
4. **Uncovering**: everybody's figure with its explanation. Asked for once more unless all are ticked.

| Way | Who sees a figure | Who asks |
|---|---|---|
| "I know who I am" (default, the owner's) | only its person | the others |
| "Phone on the forehead" (the classic one for one phone, added 2026-12-31) | everybody else, from the phone | the person whose turn it is |
| "The others know who I am" (the classic one without holding anything) | everybody else | everybody in turn |

In the classic way the figures are shown one after the other while that person looks away. "Look again" then shows one person all figures but the own one, so one device is enough to remind anybody.

**Phone on the forehead.** Owner, 2026-12-31: the classic way is hard to imagine on a phone, but welcome if there is a good form of it. The phone takes the place of the paper: nothing is dealt and nobody looks away. "Next: Anna" holds no secret. Anna holds the phone to her forehead, *somebody else* presses "Show the figure", and the name fills the screen with its explanation below. Any touch covers it, also one by mistake, before the phone comes down. Then: guessed, keep guessing, on to the next one (Anna keeps her figure for the next lap) or another figure. No clock, so nobody has to be quick. While a figure is shown the screen stays on (Wake Lock, where the browser has it) and fills the display, held across where that can be locked. Not tried by real people yet: whether fingers at the edge cover it too often.

## Decisions
- **No turns, no clock, no points.** The table decides who is asked next and when somebody is guessed. The device cannot know, so it does not pretend to.
- **The words of a figure are in the save**, not only its id: some figures exist in one language only. After a change of language a figure is shown in the new language if it exists there, otherwise as it was dealt. It never becomes somebody else.
- **Nothing repeats** as long as there is something new: the ids dealt last are kept on the device (at most 400), then the oldest come first. Swapped figures count as dealt.
- **A figure is on the page only while it is held.** A hint is chosen before looking and appears with the figure. When the page goes to the background, everything is covered.
- **The game scrolls to the top** at each step: under the page's header half of a small phone would be left.

## Content
173 figures in each of the 16 languages: 47 people of history, 46 from tales and books, 30 animals, 25 jobs, 25 things. 161 are the same everywhere; 12 (6 people, 6 from tales) are chosen for each language (Till Eulenspiegel, 嫦娥, الشاطر حسن, Saci-Pererê …). At least 18 of each kind are marked as easy: enough for the largest table with a swap each.

Rules:
- **People of history**: dead for at least 70 years. No founders of religions, nobody who is worshipped, nobody known mainly for cruelty. Nobody whose name is mainly a brand today: Frida Kahlo, Picasso and Tesla are left out for that reason.
- **Hints** say when, where and what for. They judge nobody. Everybody from history and from tales has one; animals, jobs and things only where it helps to answer.
- **Jobs** in languages with gender are mixed against the cliché (Feuerwehrfrau, Friseur, Pilotin), because "Am I a woman?" needs an answer there.
- No Santa Claus, no tooth fairy: a child at the table may believe in them.

Why the invented figures are free: folk tales, myths and legends have no author (Grimm d. 1859/1863, Perrault d. 1703 wrote them down). The others by author: Shakespeare and Cervantes d. 1616, Defoe 1731, Swift 1745, Beaumont 1780, Bürger 1794, Southey 1843, Dumas and Dickens 1870, Andersen 1875, Collodi 1890, Stevenson 1894, Carroll 1898, Spyri 1901, Verne 1905, Twain 1910, Salgari 1911, Stoker 1912, Lesya Ukrainka 1913, Doyle 1930, Kipling 1936, Leblanc 1941, Niimi Nankichi 1943. Left out although well known: Peter Pan (special right in the United Kingdom), the Little Prince, Pippi, Winnie-the-Pooh. Names and descriptions follow the books, never a film.

## How sure the languages are
Written without a native reader. Sure: de, en. Good: nl, fr, es, it, pt (Brazilian). Fairly good: pl, ru, uk, ja, zh-Hans. Should be read by a native speaker before the preview badge goes: ko, tr, ar, hi. Spanish uses "vosotros" for the group, which sounds European in Latin America.

## Open questions
- Is the default (figures known to their person) the one the owner likes best at the table?
- Albert Einstein's name is marketed under licence in some countries. A name in a guessing game is no merchandise, but the owner may prefer to leave him out.
- Eleven figures with hints at once (classic way, 12 people) are longer than a small phone's screen.
