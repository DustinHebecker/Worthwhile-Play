import type { Adventure, Rule, Verb } from './types';

/**
 * Text keys are derived from the structure (docs/design/adventures.md § 3.2), never written by hand:
 *
 *   scene.<scene>.name | .desc | .desc.<n> | .enter.<n>
 *   hs.<scene>.<hotspot>.name | .desc | .<verb>.<n> | .item.<item>.<n> | .clue.<clue>.<n>
 *   item.<item>.name | .desc          clue.<clue>
 *   combo.<a>.<b>.<n>  (a < b)        deduce.<a>.<b>.<n>  (a < b)
 *   dlg.<dialogue>.<node> | dlg.<dialogue>.<node>.<option>
 *   goal.<goal>.title | .hint.1-3     chapter.<chapter>     ending.<ending>
 *   guise.<guise>.name  (who the player is passing for, in the scene header)
 *   duel.<duel>.name | .won | .lost | .intent.<intent> | .move.<move>  (name and moves label the fight panel)
 *   room.<room>.solved.<stage> | .failed.<stage>   (stage = index; `failed` only for stages with a failure)
 *   obj.<object>.<state> | obj.<object>.blocked.<n>  (a time object's state description; a refused power)
 *   era.<era>.name   (the era badge in the scene header)
 *   hs.<scene>.<hotspot>.way.<use|take>   (optional: the label of a way-on button in a time room)
 *
 * `<n>` is the index of the rule in its list. Ids contain no dots, so keys are unambiguous.
 */
export const sceneKey = (scene: string, part: 'name' | 'desc'): string => `scene.${scene}.${part}`;
/** A conditional scene description (`Scene.desc`). */
export const sceneDescKey = (scene: string, n: number): string => `scene.${scene}.desc.${n}`;
export const enterKey = (scene: string, n: number): string => `scene.${scene}.enter.${n}`;
export const hotspotKey = (scene: string, hs: string, part: 'name' | 'desc'): string => `hs.${scene}.${hs}.${part}`;
export const verbKey = (scene: string, hs: string, verb: Verb, n: number): string => `hs.${scene}.${hs}.${verb}.${n}`;
export const itemOnKey = (scene: string, hs: string, item: string, n: number): string => `hs.${scene}.${hs}.item.${item}.${n}`;
export const clueOnKey = (scene: string, hs: string, clue: string, n: number): string => `hs.${scene}.${hs}.clue.${clue}.${n}`;
export const itemKey = (item: string, part: 'name' | 'desc'): string => `item.${item}.${part}`;
export const clueKey = (clue: string): string => `clue.${clue}`;
const pair = (a: string, b: string): string => (a < b ? `${a}.${b}` : `${b}.${a}`);
export const comboKey = (a: string, b: string, n: number): string => `combo.${pair(a, b)}.${n}`;
export const deduceKey = (a: string, b: string, n: number): string => `deduce.${pair(a, b)}.${n}`;
export const lineKey = (dialogue: string, node: string): string => `dlg.${dialogue}.${node}`;
export const optionKey = (dialogue: string, node: string, option: string): string => `dlg.${dialogue}.${node}.${option}`;
export const goalKey = (goal: string): string => `goal.${goal}.title`;
export const hintKey = (goal: string, tier: number): string => `goal.${goal}.hint.${tier}`;
export const chapterKey = (chapter: string): string => `chapter.${chapter}`;
export const endingKey = (ending: string): string => `ending.${ending}`;
export const intentKey = (duel: string, intent: string): string => `duel.${duel}.intent.${intent}`;
export const duelKey = (duel: string, part: 'name' | 'won' | 'lost'): string => `duel.${duel}.${part}`;
export const moveKey = (duel: string, move: string): string => `duel.${duel}.move.${move}`;

export const roomKey = (room: string, outcome: 'solved' | 'failed', stage: number): string => `room.${room}.${outcome}.${stage}`;
export const objStateKey = (obj: string, state: string): string => `obj.${obj}.${state}`;
export const blockedKey = (obj: string, n: number): string => `obj.${obj}.blocked.${n}`;
export const guiseKey = (guise: string): string => `guise.${guise}.name`;
export const eraKey = (era: string): string => `era.${era}.name`;
/**
 * The optional label of a place's way-on button in a time room (§ 9.8 T3), per verb: "Crawl through", "Take the
 * core". Not required (the button falls back to the place's name); once the reference locale has one, every
 * locale must (checker).
 */
export const wayKey = (scene: string, hs: string, verb: 'use' | 'take'): string => `hs.${scene}.${hs}.way.${verb}`;

/** Every optional text key an adventure may give: the way labels of the places in its time-room scenes. */
export function optionalTextKeys(adv: Adventure): string[] {
  const rooms = new Set((adv.time?.rooms ?? []).map((r) => r.scene));
  return adv.scenes
    .filter((scene) => rooms.has(scene.id))
    .flatMap((scene) => scene.hotspots.flatMap((hs) => (['use', 'take'] as const).filter((v) => hs.on?.[v] !== undefined).map((v) => wayKey(scene.id, hs.id, v))));
}

/** Every text key the adventure can show, in a stable order (the reference for translation completeness). */
export function textKeys(adv: Adventure): string[] {
  const keys: string[] = [];
  const rules = (list: readonly Rule[] | undefined, key: (n: number) => string): void => list?.forEach((_, n) => keys.push(key(n)));
  for (const scene of adv.scenes) {
    keys.push(sceneKey(scene.id, 'name'), sceneKey(scene.id, 'desc'));
    scene.desc?.forEach((_, n) => keys.push(sceneDescKey(scene.id, n)));
    rules(scene.onEnter, (n) => enterKey(scene.id, n));
    for (const hs of scene.hotspots) {
      keys.push(hotspotKey(scene.id, hs.id, 'name'), hotspotKey(scene.id, hs.id, 'desc'));
      for (const [verb, list] of Object.entries(hs.on ?? {})) rules(list, (n) => verbKey(scene.id, hs.id, verb as Verb, n));
      for (const [item, list] of Object.entries(hs.items ?? {})) rules(list, (n) => itemOnKey(scene.id, hs.id, item, n));
      for (const [clue, list] of Object.entries(hs.clues ?? {})) rules(list, (n) => clueOnKey(scene.id, hs.id, clue, n));
    }
  }
  for (const item of adv.items) keys.push(itemKey(item.id, 'name'), itemKey(item.id, 'desc'));
  for (const clue of adv.clues) keys.push(clueKey(clue.id));
  for (const c of adv.combinations) rules(c.rules, (n) => comboKey(c.items[0], c.items[1], n));
  for (const d of adv.deductions) rules(d.rules, (n) => deduceKey(d.clues[0], d.clues[1], n));
  for (const d of adv.dialogues) for (const node of d.nodes) {
    keys.push(lineKey(d.id, node.id));
    for (const o of node.options) keys.push(optionKey(d.id, node.id, o.id));
  }
  for (const g of adv.goals) keys.push(goalKey(g.id), hintKey(g.id, 1), hintKey(g.id, 2), hintKey(g.id, 3));
  for (const c of adv.chapters) keys.push(chapterKey(c.id));
  for (const e of adv.endings) keys.push(endingKey(e.id));
  for (const d of adv.duels ?? []) {
    keys.push(duelKey(d.id, 'name'), duelKey(d.id, 'won'), duelKey(d.id, 'lost'));
    for (const i of d.intents) keys.push(intentKey(d.id, i.id));
    for (const m of d.moves) keys.push(moveKey(d.id, m.id));
  }
  for (const room of adv.time?.rooms ?? []) {
    room.stages.forEach((st, n) => {
      keys.push(roomKey(room.id, 'solved', n));
      if (st.failure) keys.push(roomKey(room.id, 'failed', n));
    });
    for (const o of room.objects) {
      for (const st of o.states) keys.push(objStateKey(o.id, st));
      o.blocked?.forEach((_, n) => keys.push(blockedKey(o.id, n)));
    }
  }
  for (const era of adv.eras ?? []) keys.push(eraKey(era.id));
  for (const x of adv.guises ?? []) keys.push(guiseKey(x.id));
  return keys;
}
