import type { AdventureState } from '@wp/adventure-engine';

/** Scenes of Adventure A drawn in this module (registered in `art.ts`); helpers come from `./art`. */
export const ART_LATE_C: Readonly<Record<string, (state: Readonly<AdventureState>) => SVGGElement>> = {};
