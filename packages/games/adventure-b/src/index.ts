import { defineAdventureGame } from '@wp/adventure-engine';
import { stationArt } from './art';
import { content } from './content';
import { metadata } from './metadata';
import { MIGRATIONS } from './migrations';
import { ADVENTURE_B } from './structure';

export default defineAdventureGame({ metadata, adventure: ADVENTURE_B, art: stationArt, content, migrations: MIGRATIONS });
