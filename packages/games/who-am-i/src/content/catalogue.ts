import type { Kind } from '../rules';

/**
 * The figures every language has, by kind; `+` marks those children know (the pool "easy"). Each language adds
 * `OWN[kind]` figures of its own, which people there know and others may not. Why each invented figure is free to use:
 * docs/design/who-am-i.md. Ids are kept in saves and in the memory of dealt figures: never give one a new meaning.
 */
const LISTS: Readonly<Record<Kind, string>> = {
  history: `+cleopatra +tutankhamun nefertiti +caesar archimedes qin-shi-huang al-khwarizmi ibn-sina ibn-battuta +marco-polo
    mansa-musa murasaki sejong zheng-he gutenberg +leonardo michelangelo copernicus magellan +galileo +shakespeare +newton
    +mozart +beethoven +napoleon +braille +darwin +andersen +eiffel verne nightingale lovelace tubman +edison +van-gogh
    +curie hokusai amundsen +einstein +wright +joan-of-arc`,
  tales: `+red-riding-hood +snow-white +cinderella +sleeping-beauty +rapunzel +puss-in-boots +gretel +frog-prince
    +rumpelstiltskin +little-mermaid +snow-queen +ugly-duckling +pinocchio +alice sherlock-holmes +dracula +robin-hood
    king-arthur don-quixote dartagnan captain-nemo +robinson-crusoe +gulliver +mowgli tom-sawyer +aladdin +sindbad +ali-baba
    scheherazade sun-wukong +heracles medusa odysseus +mulan anansi baba-yaga nasreddin momotaro juliet pied-piper`,
  animals: `+elephant +giraffe +lion +penguin +kangaroo +crocodile +owl +hedgehog +bee +butterfly +shark +dolphin +octopus
    +tortoise +camel +polar-bear +squirrel +bat +frog +snail +peacock +wolf +horse +panda +parrot +spider chameleon sloth
    platypus seahorse`,
  jobs: `+firefighter +baker +pilot +teacher +doctor +farmer +police +hairdresser +cook +astronaut +gardener +postie +clown
    +bus-driver +dentist +painter +vet +diver architect beekeeper judge conductor detective clockmaker lighthouse-keeper`,
  things: `+umbrella +bicycle +toothbrush +balloon +key +snowman +clock +book +scissors +pillow +ladder +kite +candle
    +football +glasses +fridge +spoon +rainbow +moon +volcano compass suitcase mirror lift piano`
};

export interface Common {
  readonly id: string;
  readonly kind: Kind;
  readonly easy: boolean;
}
export const COMMON: readonly Common[] = (Object.entries(LISTS) as [Kind, string][]).flatMap(([kind, list]) =>
  list.trim().split(/\s+/).map((word) => ({ id: word.replace('+', ''), kind, easy: word.startsWith('+') }))
);
export const OWN: Readonly<Partial<Record<Kind, number>>> = { history: 6, tales: 6 };
