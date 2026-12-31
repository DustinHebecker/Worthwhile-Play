# 0025 — Games for several people at one device

Status: Accepted (2026-12-31; extends 0002)

## Context
The owner asked (2026-12-31) for small, family-friendly games for several people, mainly such that do not need input all the time: they "provide information at the beginning, but can then be used almost without the device", like a "who am I" or an "imposter"; card games "where the device is always handed on and only then the player's cards become visible"; and something with curves on one screen. There is no server and there will be none: everybody sits round one phone or tablet.

## Decision
- **`GameMetadata.players?: { min, max, device }`** tells the catalogue how many can play and how much they need the device: `start` (at the beginning, hardly after that), `pass` (handed on), `shared` (all at one screen). Games that only add computer opponents do not set it.
- **`@wp/party`** (orchestrator) is the only way to hand the device on and to show a secret:
  - `createPeopleEditor`: names in the order of the seats; `GameContext.people` keeps them on the device for all games, "Delete all saved games" removes them.
  - `createHandover`: "Give the device to Anna". Nothing of Anna's is in the page before she says it is her: not hidden, but absent.
  - `createPeek` / `createSecretTurn`: a secret is in the page only while finger, mouse or key hold it; a click without a press (assistive technology) opens and closes it.
- **Secrets and saves.** A save holds the secrets as plain JSON; it stays on the device. After a reload, a pause or a page that was in the background a game always starts again at the handover, never with an open secret. Secrets never appear in the title, in the address, in announcements to a live region outside the peek, or in the console.
- **Set-up in the game** (`setupInGame`, `settings: []`): names first, few choices, "Start". The names of the last time are there already; a round begins with two presses.
- **The device lies in the middle.** After the secrets a game for `start` shows one calm screen that everybody may see, readable from a metre away, that needs no press for minutes; it must neither run on a clock nor lose anything when the screen goes dark. A clock is an option that is off, and it never decides alone.
- **Points** are optional and only for the evening: no tables over time, no ranking, no loser called out. Whoever is out of a round has something to do or waits less than two minutes.
- **Content** (names, words, tasks): written by us, for ages 8 and up at one table with grandparents; no living persons, no brands, no figures under copyright, nobody's religion, body or origin as a joke. The same number of entries in each of the 16 languages, chosen for the language instead of translated where a word would give itself away (gender, compounds, double meanings).
- **A person playing alone** is never asked to pretend to be several. Computer players only where they are honest and good enough.

## Consequences
+ Every such game hands the device on in the same way; people learn it once.
+ The start page can list them by number of people and by how much they need the device.
− Whoever really wants to look can look into the storage of the browser. That is accepted: it is a game at one table.
