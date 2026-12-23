# Adventure C — concept: a secret agent nobody has ever seen

Status: **started with increment C1** (2026-12-22): the owner asked for a third adventure "with a secret agent at its core", read the plan and said to begin. No open point of section 9 was answered separately, so C1 follows the recommendations there; each can still be changed after the owner's play test, which is what C1 is for. On 2026-12-23 the owner asked to go on with C at once and to correct later, so **C2 (chapters 3–6) was written before that play test**; with C2 online they asked for chapters 7–10 (**C3**) at once, and then for chapters 11–13 (**C4**): **the adventure is written to its end**, and the play test that C1 was made for is still to come. The engine, the rules of fairness, the text rules, the controls and the tests of `docs/design/adventures.md` apply unchanged unless this document says otherwise.

Id: `adventure-c`. Working title: ***Agent Nobody* / *Agent Niemand***. A first web search (2026-12-22) found no game or novel of that name; it is not a trademark search. The earlier working title *The Dead Letter Office* was dropped: a game called *Dead Letter Dept.* came out in 2025.

## 1. Premise

A small neutral harbour city lies between two larger neighbours that have not been on speaking terms for years. Its secret service is tiny, badly heated, and hides behind a real public office: the **Dead Letter Office**, where letters go that cannot be delivered. You sort them.

One morning a letter arrives for **an agent of your own service, code name *Nobody***. You look the agent up, to forward it. The file is thick: sixteen years of missions, expenses, commendations. And there is no such person. Nobody was invented long ago, by a department head who needed a bigger budget. Since then both neighbours have spent a fortune on hunting, bribing and fearing Nobody, and because each believes the other is being watched, neither has dared to start a war.

Now somebody else has begun to write **as** Nobody, and what they write is about to start one. There is only one way to find out who: somebody has to go out there and be Nobody. Everybody else in the office has a family, a cold or a pension to think of.

- **Protagonist**: a clerk of the Dead Letter Office, unnamed and ungendered as in A and B. No licence for anything. The tools of the trade are the ones a clerk has: patience, handwriting, timetables, stamps, and the habit of reading what is really on the paper.
- **Core mystery**, in layers: (1) who writes as Nobody (three suspects, each with a reason); (2) that the forged messages use the office's own old forms, so the leak is at home; (3) that the invented agent was not invented for the budget at all: the founder of the office made up a common enemy on purpose, so that two frightened neighbours would keep the peace.
- **Theme**: A asks who may read and keep a memory; B asks what a cause is. **C asks what people believe, why, and who is responsible for it.**
- **Tone**: dry and warm rather than cynical; fog, brass, wet coats, night trains, hotel corridors. No glamour, no gadgets that solve problems, no femme fatale, no villain's lair, no torture, no assassination. Danger is being found out, and being found out costs a scene, never a life.
- **Period and place**: invented, around the time of telegraph offices and express trains. No real countries, services, wars, flags or languages; the two neighbours are named by their direction of the wind (*the Windward* and *the Lee side*, working names), so that nothing reads as a comment on real politics.

### Two endings, neither "bad"

- `nobody-retires`: the truth is laid before both delegations. Nobody never existed; for the first time in sixteen years the two sides have to talk to each other instead.
- `nobody-stays`: the forger is stopped quietly and the legend goes on, in better hands: yours. The peace holds, and only you know what it rests on.

## 2. What is new: covers and beliefs

A's verbs are looking and deducing, B's are time powers. C adds two systems, both of them pure state and both checkable.

### 2.1 Covers: who you are changes what a place is

You carry **papers**, and at any time you wear one cover: *the piano tuner*, *the wagon inspector*, *the widow's lawyer*, *the lost guest*. A cover opens doors and topics and closes others; the same scene offers different things to a tuner and to an inspector. Rules:

1. A cover is changed only where nobody sees it (marked places); never in the middle of a scene with people in it.
2. Everybody who has met you remembers **one** cover. Meet the same person in another one and you are **recognised**: you are politely shown out, the scene starts over, and you know more than before. That is the "lost fight" of C.
3. A cover must be **earned**: a paper, a tool and one thing the real person would know (three clues: evidence, never a guess).

### 2.2 Beliefs: planting a sentence and seeing where it comes out

People believe things, and they talk. You can tell three suspects three slightly different versions of the same harmless fact. Whichever version turns up in the next forged letter shows the leak. The journal shows what you told whom (words and signs, never colour alone). This is the classic *marked copy* test; as a puzzle it is a small experiment: choose the versions so that the result can only mean one thing.

### 2.3 Ciphers that work in 16 languages

The obvious spy puzzle is a letter cipher, and it does not survive localization: a shifted alphabet has no meaning in Chinese, and a solution word would have another length in every language. **Rule: ciphers in C never work on letters.** They work on things every locale shares:

- **code books**: groups of three signs stand for whole words; the player finds the right book, edition and page, and the *locale's text* gives the words;
- **transposition**: a message cut into strips of pictograms, put back into order by what the strips show;
- **grilles**: a card with holes laid over a printed page; which way up it goes is the puzzle;
- **timetables and stamps** as carriers: departure times, perforations, the order of the stamps on an envelope.

No puzzle needs a pen, and every mechanism has a text view for screen readers.

## 3. Danger without a game-over (P1: both kinds of enemy)

- **To outwit**: the watcher on the pavement opposite, who is always one street behind; the hotel porter with a perfect memory for shoes; the customs dog that likes sausage and dislikes glue; the night train's conductor and his round.
- **To face**, turn by turn, with announced moves as in A: an interrogation, a card game in which the stake is a passport, a struggle over a briefcase in a luggage van (umbrella against walking stick), and at the end the forger, in a duel of letters. No firearms anywhere.

**A gap found while building A's moot (chapter 24):** in `duel` every move lands on every open intent, so "this answer fits only that question" cannot be expressed, and the moot was built from shown clues instead. Interrogations are the heart of C, so C needs a small engine extension, `Duel.moves[].on?: intent ids` (a move lands only on the intents it names; left out = as today). It is additive: A's fights keep their meaning, and a property test asserts that.

## 4. Chapters

One region per chapter, two or three scenes, about 1.3 k English words each (measured: A's second season has 1.3–1.4 k). Each chapter has a core no earlier chapter of A, B or C has.

| Ch. | Region | Core puzzle | Enemy |
|---|---|---|---|
| Prologue | *The Dead Letter Office* | sorting undeliverable letters by evidence (stamp, dirt, hand): the game's own tutorial; the letter for Nobody | — |
| 1 | *The file* | sixteen years of expenses: which missions cannot have happened (two trains, one evening) ⇒ Nobody does not exist | — |
| 2 | *Papers* | the first cover: a paper, a tool, one thing the real person would know | the porter, who knows shoes |
| 3 | *The night train* | the conductor's round and four compartments: being seen in the right place at the right minute (planning, no clock) | the conductor (puzzle) |
| 4 | *The luggage van* | a code book cut in two; its second half travels with somebody else | **fight**: umbrella against walking stick |
| 5 | *The spa hotel* | two covers in one house: who may meet whom (a graph of acquaintances) | recognition (2.1, rule 2) |
| 6 | *The marked copy* | three suspects, three versions, one experiment | — |
| 7 | *The watcher* | shedding a follower on a street plan, turn by turn: he always takes the shortest way, and that is his weakness | the watcher (pursuit puzzle) |
| 8 | *The cable station* | two bearings to one hidden transmitter; the third bearing is a lie | the sea fog |
| 9 | *The card game* | bluffing with open rules: what your opponent must believe you hold | **fight**: the game itself |
| 10 | *The embassy ball* | all covers at once, one evening, in rooms that see each other | the porter again, with new shoes |
| 11 | *The interrogation* | you are the one being questioned: answer truthfully and still say nothing | the form: five questions, no answer twice (as built: a puzzle, not a `duel`) |
| 12 | *The office at night* | the forger is one of us; the proof lies among the undeliverable letters, where nobody ever looks: a card with five windows (§ 2.3) | **fight**: the registrar, a duel of words |
| 13 | *The table* | both delegations, one true letter, and the choice | mistrust: nobody at the table may know more than the other |

About 18 k English words and 3½–4 hours of play. That time is an estimate: it scales A's catalogue figure (about seven hours for 26 chapters), which itself has not been measured with real players.

### As built: C1 (prologue, chapters 1–2)

- **Prologue** (`office.ts`, scene `sorting-room`): three letters, three rounds, the postmen's notes decide. The messenger brings the fourth letter. **Chapter 1** (`registry`, `director-room`): four expense slips and a timetable, three deductions (a train that never ran, an evening in two places, therefore no such agent); the director adds why the invention keeps the peace, and opens the letter. **Chapter 2** (`papers.ts`, scenes `stamp-room`, `tuner-yard`, `hotel-hall`): the cover *piano tuner* from a paper (three rings, last year's pattern, this year's change: one of 27), a tool (the fork that draws the string's four lines in the sand) and one thing only the tuner knows (the key that sticks). The porter asks three questions, two of them without a word (`duel` with `talk` and `on`). The key sticks because it is a letter box: a ticket for the night train, compartment seven.
- **Covers** are one flag so far (`tuner-cover`), shown by `guises` in the scene header and in the picture. The rules of § 2.1 about changing and being recognised come with the second cover (chapter 5).
- **Planted, not used yet**: the registrar's loving round hand on the drawers *and* on the reports; the founder's photograph from behind, with a bicycle; the messenger's bicycle clip; more pins on both shores.
- **For the writers of later chapters (spoilers)**: the registrar wrote all of Nobody's reports for sixteen years. When the department was to be closed he wrote one letter too many, to keep the file alive; he never meant it to be believed so well. The founder is the messenger, who gave up the director's chair to carry the letters himself.
- **Numbers**: 5.5 k English words (1.85 k per chapter, more than the 1.3 k planned: a new cast has to be introduced), 1 731 states, shortest solution 42 actions, golden walkthrough 65.
- **Found on the way**: the checker reported dialogue nodes at the end of a longer chain as unreachable (it took a new node from its queue for every comparison); fixed with a test.

### As built: C2 (chapters 3–6)

- **Chapter 3, the night train** (`train.ts`, scenes `platform`, `wagon`). Planning without a clock: every door takes one minute, and the conductor goes one place further on his round (seat, five, six, seven, eight, lamp, then back along the corridor). Whoever is where he goes *next* is taken back to seven. Compartments six and eight are open to you only after he has been there, so the way through is to walk behind him: stay in seven, scissors from five, your peg from his board, back to seven. The lady believes that you are Nobody once the board says you are not on the train. Being caught costs the round and never a thing or a clue (exhaustive test over all reachable positions).
- **Chapter 4, the luggage van** (scene `van`). Duel P1, umbrella against walking stick: lunge, sweep, hook, each with its own counter (`duel` with `on` and `blocks`). Three torn second halves, only the toothed edge fits. A light signal is looked up across both halves; the second one was torn from a book lying the other way up, so its lines count from the bottom (one of four labels; the plain reading leads to another one, which says why it is wrong). Nobody leaves without having asked who hired the gentleman: chapter 5 needs it, and he stays on the train.
- **Chapter 5, the spa** (`spa.ts`, scenes `bath-cabin`, `pump-room`, `music-room`). Two covers in one house (§ 2.1, rules 1 and 2). Everybody who has met you remembers one cover (`known-*`); going into a room as somebody else than the people in it know ends the day. The famous third spring makes the whole house forget the day overnight, so a wrong plan costs one night and nothing else. Guests only get a glass, tuners only get to the piano, and the consul is with the one in the morning and with the other in the afternoon.
- **Chapter 6, the marked copy** (`copy.ts`, scenes `tea-kitchen`, `long-corridor`). Of 27 ways to fill three trays exactly one proves anything: the versions differ, and nobody is told of a place where they can see on Sunday that it is not true. The four menu lines that send the slips off are the same sentence, so the menu gives nothing away; the messenger says what is wrong with a plan that proves nothing.
- **Ending** `marked-end` is provisional. The ending of C1 (`ticket-end`) is gone; a save that stood there goes on at the platform (content version 2, `migrations.ts`). All 1 731 reachable version-1 states were migrated and can be finished.
- **Planted, not used yet**: the man with yesterday's newspaper (chapter 7 is his); the dog without a label; the borrowed scissors; the light book itself; whoever pays in unused postage stamps has a drawer full of them; the registrar does not write on Sundays; the choir and its parrots.
- **For the writers of later chapters (spoilers)**: the sentence that comes back went through the *director's* room. That is true and still misleads: she dictates what goes into Nobody's file, and the registrar takes it down. The result proves a way, not a hand, and the text says so.
- **Numbers**: 15.6 k English words for seven chapters (2.2 k per chapter; about a fifth of it is feedback to wrong plans, which these four puzzles need more of than C1's), 52 101 states, shortest solution 93 actions, golden walkthrough 145.
- **Found by the checker**: the gentleman's answer could be missed for good (dead end in chapter 5); fixed by the rule above.

### As built: C3 (chapters 7–10)

- **Chapter 7, the watcher** (`town.ts`, scenes `old-town`, `kiosk`). A street plan with nine places and eleven streets, one step at a time (engine: `Pursuit`, ADR 0014). The man with the newspaper keeps two streets away and follows by the shortest way; between two equally short ones he takes the one through the park. He waits across the swing bridge, in your way. Lure him round over the stone bridge, turn back, cross by the swing bridge: when you are with the bridge keeper, he is on her bridge, and she turns it. 34 positions, one of them solves it, none is lost; five steps are the shortest way. The plan was chosen by a search over variants: an earlier rule (he loses you at four streets, crowds slow him down) was solvable but random walking practically never found it, and in a second plan the hut alone was enough.
- After each step the picture *and a sentence* say where he stands, so the chase can be played without the picture.
- **Chapter 8, the cable station** (`coast.ts`, scenes `cable-station`, `lighthouse-room`, `sea-chart`, `ice-house`). A loop aerial falls silent on the line to the sender: finding somebody by hearing nobody. Two lines are your own, the third comes from the lightship and is one notch out, which shows by the harbour horn, whose place everybody knows. The chart is data (`CHART`), and the tests compute every direction in the text, the three crossings and the lie from it. The sender runs by clockwork: there is nobody there. You leave with the third cover, the line inspector's cap.
- **Chapter 9, the card game** (`cards.ts`, scenes `ferry-deck`, `ferry-saloon`). King beats Knave, Knave beats Nobody, Nobody beats King. The rules of her play are open: a straight face gets the King; a sigh is taken for the card it meant last time; the invitation is on the table only when the same sigh has meant the same card twice. So the bluff is built out of honesty. Nothing is ever lost but buttons; this is a duel in the story, not in the engine.
- **Chapter 10, the ball** (`ball.ts`, scenes `embassy-steps`, `cloakroom`, `gallery`, `winter-garden`, `ballroom`). The porter again (duel P1 with words): the answer that was useless in chapter 2, praise, is right now, and the one that helped is not. Then all three covers in one evening, in rooms that see each other: with the lights on, the lady of Windward and the consul of Leeward see and remember you even through a wall of glass. As the inspector you put out the lights; the dark lasts for four doors, exactly enough for both. Being recognised ends the evening, not the ball (it lasts a week), and never costs a letter.
- **Ending** `ball-end` is provisional: the harbour police have a few questions (chapter 11). Content version 3: the end of C2 (`marked-end`) becomes the first step into the old town. All 52 101 reachable version-2 states can be finished (searched once by script, forward from every one of them).
- **Planted, not used yet**: the label in the round, loving hand on the key of the ice house, the same hand as on the registry's drawers; a sender made of things an office throws away; the loop on the lightship turned "with a letter from your office"; both fleets sail in the last night of the year, in the same words; the operator's four reports that were answered very courteously; the watcher from Windward is still owed an evening.
- **For the writers of later chapters (spoilers)**: the two answers are the registrar's doing as much as the offers are: he wrote for both sides what he thought each wanted to read, and did not expect anybody to act on it. The player can say "Nobody" truthfully in chapters 9 and 10; chapter 11 turns that round (truthful answers that say nothing).
- **State budget**: the whole adventure has 14 011 states now, fewer than C2 had alone (52 101). Three leftovers of earlier chapters were multiplying everything after them: the porter's `nerves`, two lessons of the train that need not be learned there (now learned at the latest when you leave it), and the three answers about Sunday (now needed before the slips go off; the messenger says so). Later regions are off the map, so nobody wanders back.
- **Numbers**: 26.4 k English words for eleven chapters (2.4 k per chapter), shortest solution 151 actions, golden walkthrough 219.

### As built: C4 (chapters 11–13)

- **Chapter 11, the interrogation** (`watch.ts`, scenes `watch-bench`, `question-room`). The harbour police ask five questions that hang on the wall outside, printed on a form; five true answers lie on the table as things. No answer is taken twice. “Nobody”, the answer that has opened every door since chapter 9, is true for four of the five and is the only one for the last: it has to be saved. Of the 120 orders exactly one fills the form (exhaustive). A wrong answer costs a sheet of paper. The planned `duel` was not used: a cycle of announced moves would have hidden the point, which is planning from the end.
- **Chapter 12, the office at night** (`night.ts`, scenes `night-room`, `night-registry`, `lamp-registry`). The **grille** promised in § 2.3: a card with five windows, three letters, four ways to lay it, twelve readings; one of them is the offer, word for word. The proof was under the cat all the time, on the pile marked “urgent” (prologue), and the bathrobe of chapter 5 moves her. In every locale the fragments are taken literally, and in their order, from that locale's own letter (tested in all 16), so the puzzle needs no letter arithmetic and no pun. Then P1 with the registrar: three excuses with three proofs, and one silence (`guard`) that only patience gets through.
- **What the offer was**: not one word of Nobody's reports was invented; the registrar took all of them from letters that never arrived. The offer that is about to start a war was a love letter (“By morning there will be only one shore”). Its steep hand is also on the first page of the file: the founder's, who is the messenger.
- **Chapter 13, the table** (`table.ts`, scenes `last-evening`, `round-table`). One rule: nobody may know more than the other. Papers are laid face down at two places and in the middle, and turned over at the same time. Three rounds: each side reads the other's answer; one letter for both; the light book torn along its old tear, a half each. All ways to lay the table are compared with an independent model (16 × 2, 16 × 2 and 9 × 2 of them; 1, 1 and 2 work). Then two sentences, each asked about once more, and two endings: `nobody-retires`, `nobody-stays`.
- **Changed against the plan**: “the forger: a duel of letters” moved from chapter 13 to 12, because the forger is not an enemy; at the table the enemy is mistrust.
- **Endings**: `ball-end` is gone; a save that stood there goes on in the waiting room of the harbour police (content version 4). All 14 011 reachable version-3 states can be finished (searched once by script, forward from every one of them). `complete` is set.
- **Payoffs of what was planted**: the registrar's round hand, Sundays, the drawer of stamps, “in rather good style”, the honest gloves, the photograph from behind, the bicycle clip, “I would not know where to ring”, the two readers of one newspaper, the turned loop “with a letter from your office”. Left open on purpose: to whom the love letter was written, and where the dog without a label was meant to go.
- **Numbers**: 36.7 k English words for fourteen chapters (2.6 k per chapter, the finale 3.5 k: seven scenes, two endings and a great many answers to wrong plans; the budget test was raised from 2 500 to 2 650 words per chapter), 15 077 states, shortest solution 211 actions, golden walkthrough 289.
- **Seen as a whole on a phone** (engine: `Scene.whole`, additive): scenes in which everything has to be seen at once are drawn as narrow as their places allow, and actions open below the picture, as in time rooms. C3 had enlarged the places of the old town, the sleeping car and the saloon for that, but outside time rooms the engine still drew every picture at least 640 px wide, so on a phone the chase had to be panned. Now ten scenes of C use it (tested in a browser at 412 px).
- **Not measured**: how long it takes to play, and whether chapters 7, 10 and 12 explain themselves. Only the owner's play test can say that.

## 5. Fairness and the checker

Everything in 2 and 3 is flags, items and clues, so today's checker covers it: no dead ends, a hint for every goal, all texts reachable. New checks for C:

- **Covers**: from every state, a place where the cover can be changed is reachable; no cover can be lost for good.
- **Recognition** only ever resets the scene (asserted over all reachable states, as for A's figure under the ice).
- **The marked copy**: of all ways to plant three versions, at least one identifies the leak, and a planting that proves nothing is answered by a text that says why.
- **Pursuit** (chapter 7): solved exhaustively; the shortest solution is pinned, and no position is lost for the player.

State budget: covers multiply states (4 covers × what each person remembers). Counter-measure, as in A: one-way chapters that put their flags back to rest, and at most two covers and three witnesses in play per chapter. Target below 80 k states (A has 50 k with 26 chapters, B 31 k with 13).

## 6. Originality (extends § 12 of `adventures.md`)

The spy genre is full of protected and overused material. Deliberately avoided: numbered agents, double-zero codes, a martini, a quartermaster with gadgets, tuxedo and casino glamour, self-destructing messages, masks that imitate a face, a mole called a mole, a wall through the city, any existing service, agent, villain or organisation name, any film's or novel's plot.

Three neighbours of the premise need care, because the *invented agent* is an old motif in history and fiction: (a) stories in which an innocent traveller is **mistaken** for an agent who does not exist: here nobody is mistaken for anybody; the clerk knows from chapter 1 that the agent is an invention and takes the role on purpose; (b) stories in which a salesman **invents** reports for money: here the invention is sixteen years old, it was made for peace, and the plot is about who forges it now; (c) Robert Sheckley's novel *The Game of X*, in which an amateur is passed off as a celebrated agent whose fame was made up by his colleagues: the nearest relative of "you must be the agent who never was". Here there is no fame to live up to in action scenes, the role is played with papers and patience, and the questions are who writes in that name and what the lie was good for. No scene, name, object or twist of such works is used, and each content pull request is checked against this section.

## 7. What it needs

| Part | Owner | Size |
|---|---|---|
| `packages/games/adventure-c` (content, art, 16 locales, tests, e2e) | adventure agent | as A: per four or five chapters one pull request |
| Engine: `Duel.moves[].on`; a line "You are travelling as …" with a way to read what each person knows of you | adventure agent | small, additive, own pull request |
| Catalogue: `adventure-c` joins the collection *Point & Click Adventures*; registry, dependency, preview picture | orchestrator | small |
| Art: new palette (fog, brass, lamp green), hats and coats as silhouettes; covers are told apart by hat, coat and tool, never by colour alone | adventure agent | as A |

No new dependency, no network, no recorded sound.

## 8. Increments

| Step | Content | Done when |
|---|---|---|
| C0 **(done)** | recommendations of § 9 taken as the working basis, name check of the title, ids | this document says so |
| C1 **(built)** | engine extension; prologue and chapters 1–2, all 16 locales | the owner has played it: **the point to stop or turn**, before the rest is written |
| C2 **(built)** | chapters 3–6 (train, van, spa, marked copy) | gate green, played |
| C3 **(built)** | chapters 7–10 (watcher, cable station, card game, ball); engine: `Pursuit` | gate green, played |
| C4 **(built)** | chapters 11–13, both endings, `complete` | gate green, played |

C1 comes with a play test for a reason: covers are the one idea here that could turn out to be tedious (changing back and forth), and that shows only in play. If it does, the fallback is one fixed cover per chapter; story and chapters survive that unchanged.

## 9. Open points for the owner

| # | Question | Options | Recommendation |
|---|---|---|---|
| C-1 | Tone | dry and warm (as here) · dark and serious · comedy | **dry and warm**: it carries A's voice on, and it keeps the genre's clichés at a distance |
| C-2 | Period | telegraph and night trains, invented place · near present · future | **invented past**: no phones, no cameras, and so every puzzle stays with people and paper |
| C-3 | How much fighting | as in A (four duels in 13 chapters) · fewer · more | **as in A**, two of the four with words |
| C-4 | The agent | a clerk who takes the role on (as here) · a trained agent | **the clerk**: learning the trade is the tutorial |
| C-5 | Length | 13 chapters at once · 4 first, then decide | **C1 first**, then decide |
| C-6 | Title | *The Dead Letter Office* · *Agent Nobody* · another | open until the name check |

## 10. Risks

| Risk | Mitigation |
|---|---|
| Changing covers becomes errands | at most two covers per chapter, places to change close by, C1 play test, fallback in § 8 |
| Text puzzles break in translation | § 2.3: no ciphers on letters, no solution words, no puns that carry a solution |
| States explode through memory of people | § 5: one-way chapters, limits per chapter |
| Too close to known spy stories | § 6 checklist, invented world, name check |
| Two unfinished series at once | A and B are complete before C starts; C1 stands on its own |
