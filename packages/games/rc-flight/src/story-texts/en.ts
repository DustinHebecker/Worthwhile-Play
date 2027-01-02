import type { MissionId } from '../missions';

/**
 * Machine-made translations, not checked by native speakers. Translator notes: a mission has a title (short, it stands on a card), the order as the client gives
 * it (`brief`), and what is heard afterwards (`done`). The ring, the pillar of light and the arrow are how the game marks a goal. `{take}`,
 * `{release}`, `{rope}` and `{pour}` are the names of buttons ("Take it", "Let go", "Rope down", "Drop the water"). `{n}`, `{count}`, `{far}`, `{percent}` are plain numbers.
 */
export const en = {
  say: {
    missions: 'Missions',
    number: 'Mission {n}',
    done: 'done',
    open: 'open',
    locked: 'locked',
    progress: '{n} of {count} missions done',
    unlock: 'Each mission opens when the one before it is done. More missions are on their way.',
    planes: 'Aircraft for this mission',
    limit: 'Time limit: {time}',
    limitEased: 'Time limit: {time}, more than at first',
    step: 'Task {n}/{count}',
    far: '{far}\u00a0m',
    left: '{time} left',
    reach: 'Fly into the pillar of light.',
    land: 'Land inside the ring and stand still.',
    takeWinch: 'Hover above the load, "{rope}", then "{take}".',
    takeClamp: 'Go down slowly right above the load, then "{take}".',
    drop: '"{release}" shortly before the ring: the parachute brings it down.',
    lowerWinch: 'Hover above the ring, "{rope}", and "{release}" once the load stands.',
    lowerClamp: 'Set down inside the ring, then "{release}".',
    falls: 'The load is on its way down.',
    astray: 'That was beside the ring. You get a new load at once.',
    film: 'Keep the nose on the target: {percent}\u00a0%',
    fill: 'Hover just above the water until the tank is full.',
    pour: 'Above the fire: "{pour}".',
    parts: '{n} of {count} done',
    stepDone: 'Task done.',
    won: 'Mission accomplished',
    late: 'Time is up',
    lateAbout: 'Nothing is lost. Try again as often as you like.',
    lateEased: 'Nothing is lost. Next time you have more time.',
    next: 'Next mission: {name}',
    all: 'These were all missions so far. More are on their way.',
    unsaved: 'Your progress could not be saved on this device.'
  },
  missions: {
    parcel: {
      title: 'The first parcel',
      brief: 'Your first order as a model pilot: a parcel for the village across the river. It is already in the hatch. Fly a round over the bridges to get a feel for the aircraft, then drop it over the ring. It has its own parachute.',
      done: 'The parcel has arrived, and word gets round: here is somebody who delivers.'
    },
    pizza: {
      title: 'Pizza for two terraces',
      brief: 'Two terraces above the river have ordered. Set the camera drone down beside the sunshade and let go of the box, then off to the second one.',
      done: 'Still hot, they write. There is already talk of pudding.'
    },
    fetch: {
      title: 'Forgotten in the factory',
      brief: 'A parcel was left behind between the factory halls. Pick it up yourself this time and bring it to the ring at the other end of the yard.',
      done: 'Found and delivered. Picking up works, too.'
    },
    photo: {
      title: 'A portrait of the lighthouse',
      brief: 'The harbour office needs pictures of the lighthouse from two sides. Fly into the pillar of light, turn the nose to the tower and hold it there until the picture is taken.',
      done: 'Sharp from both sides. One of them will hang in the office.'
    },
    medicine: {
      title: 'Medicine, and quickly',
      brief: 'Behind the cliff somebody is waiting for medicine, and the road is closed. First through the pillar of light, which marks the way, then drop it over the ring. This time the clock is running.',
      done: 'It came in time. Thank you, they say, and mean it.'
    },
    bulb: {
      title: 'A new bulb for the lighthouse',
      brief: 'The lamp is dark and evening is coming. Lower the bulb onto the platform at the gallery, then fly to the pillar of light and take a picture of the tower for the keeper.',
      done: 'The lighthouse is ready for the night again.'
    },
    cargo: {
      title: 'Two crates from the ship',
      brief: 'The ship’s own crane is being repaired. Fetch both crates from the deck with the winch and set them down in the ring on the quay.',
      done: 'Both crates are ashore, and the ship can leave on time.'
    },
    drill: {
      title: 'Fire drill',
      brief: 'The fire brigade is practising with two fire bowls. Fill the tank from the river, put out the first, fill up again and put out the second.',
      done: 'Both are out. The brigade notes down your number.'
    },
    mail: {
      title: 'Mail for the museum ship',
      brief: 'Mail for the old carrier, and the wind is gusting. Land on its deck, take the reply aboard and fly it back to the platform in the sea.',
      done: 'Landed on a ship in gusts: not everybody can do that.'
    },
    show: {
      title: 'The evening before the fair',
      brief: 'The fair opens tomorrow and wants pictures at dusk: first the big wheel, then the train on the roller coaster while it is running.',
      done: 'The pictures are on the posters already.'
    },
    buoy: {
      title: 'The runaway buoy',
      brief: 'A buoy has come loose and is drifting beside the museum ship. Fish it out of the water with the winch and set it down in the ring on the deck.',
      done: 'The buoy is back. It only needs a new chain.'
    },
    baskets: {
      title: 'Three parcels around the castle',
      brief: 'Supplies for three camps around the castle ruin. Drop one parcel over each ring, one after the other. Mind the towers.',
      done: 'All three camps have their supplies. Word of you has reached the next valley.'
    }
  } satisfies Record<MissionId, MissionText>
};
export interface MissionText {
  readonly title: string;
  readonly brief: string;
  readonly done: string;
}
export type StoryTexts = { readonly say: { readonly [K in keyof (typeof en)['say']]: string }; readonly missions: Readonly<Record<MissionId, MissionText>> };
