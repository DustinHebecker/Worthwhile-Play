import { defineAdventureGame } from '@wp/adventure-engine';
import { nobodyArt } from './art';
import { content } from './content';
import { metadata } from './metadata';
import { MIGRATIONS } from './migrations';
import { ADVENTURE_C } from './structure';

export default defineAdventureGame({ metadata, adventure: ADVENTURE_C, art: nobodyArt, content, migrations: MIGRATIONS });
