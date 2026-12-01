import { defineAdventureGame } from '@wp/adventure-engine';
import { prologueArt } from './art';
import { content } from './content';
import { metadata } from './metadata';
import { MIGRATIONS } from './migrations';
import { ADVENTURE_A } from './structure';

export default defineAdventureGame({ metadata, adventure: ADVENTURE_A, art: prologueArt, content, migrations: MIGRATIONS });
