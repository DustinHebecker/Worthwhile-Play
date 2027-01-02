import type { MissionId } from '../missions';

/**
 * Machine-made translations, not checked by native speakers. Translator notes: a mission has a title (short, it stands on a card), the order as the client gives
 * it (`brief`), and what is heard afterwards (`done`). The ring, the pillar of light and the arrow are how the game marks a goal. `{take}`,
 * `{release}`, `{rope}`, `{pour}` and `{blast}` are the names of buttons ("Take it", "Let go", "Rope down", "Drop the water", "Blast"). `{n}`, `{count}`, `{far}`, `{percent}` are plain numbers.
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
    takeFrame: 'Come down right over the module, then "{take}".',
    lowerFrame: 'Go down low inside the ring, then "{release}" the module.',
    fly: 'Through the gates, one after the other.',
    crash: 'Crash into the ring, on purpose.',
    away: 'Get at least {away}\u00a0m away from it.',
    blast: 'Far enough: "{blast}".',
    blasted: 'Now watch.',
    crew: 'Now you fly: {name}.',
    falls: 'The load is on its way down.',
    astray: 'That was beside the ring. You get a new load at once.',
    film: 'Keep the nose on the target: {percent}\u00a0%',
    fill: 'Hover just above the water until the tank is full.',
    skim: 'Fly low over the water until the tank is full.',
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
    },
    snow: {
      title: 'Snowed in',
      brief: 'The hut on the ridge is snowed in and needs medicine. Fly past the pillar of light on the slope, then lower the box into the ring beside the hut. It is snowing, and the wind is gusting.',
      done: 'The stove is warm, the medicine is there, and they wave with a red scarf.'
    },
    modules: {
      title: 'One machine, three trades',
      brief: 'Your crane helicopter carries a box, but this job needs a winch. Set the box down in the ring, take the winch module into the frame and lift the crate onto the ship with it.',
      done: 'Three trades in one machine. The harbour will remember that.'
    },
    walkway: {
      title: 'A walkway of three beams',
      brief: 'A short walkway is to be built above the river. Lay three beams onto their sleepers, each in its ring, one after the other.',
      done: 'It fits. The first walkers are already crossing it.'
    },
    cavern: {
      title: 'Light for the cave',
      brief: 'Two camps of cave researchers need lamps. Carry one into the first hall and one into the hall of crystals. Lamps are fragile, and the cave is narrow.',
      done: 'Now they can see what they have been writing down all along.'
    },
    crash: {
      title: 'Crash test',
      brief: 'A maker of foam blocks wants to know what they can take. Fly round through the pillar of light and then straight into the wall. For once, that is the order. Nobody is near.',
      done: 'The blocks held. The aircraft did, too, more or less.'
    },
    roof: {
      title: 'A garden on the roof',
      brief: 'The roof with the rings is to turn green. Two plant pots stand on the pavement. Bring both of them up and set them down gently.',
      done: 'The first garden of the street with a view over all the others.'
    },
    smoke: {
      title: 'Smoke on the slope',
      brief: 'Dry grass is burning above the cliff in two places. Fly the fire-fighting plane low over the sea until its tank is full, and drop the water on the smoke. You have six minutes.',
      done: 'Both are out before the wind turned. Well flown.'
    },
    relay: {
      title: 'Two aircraft, one parcel',
      brief: 'A parcel from far away. Bring it with the giant flying boat and settle on the bay before the platform. There the sea helicopter takes over and carries it to the museum ship.',
      done: 'From wing to rotor, and nobody got wet feet.'
    },
    seeds: {
      title: 'Rare seeds',
      brief: 'Two parcels of rare seeds stand between the palms. Fly in through a door of the palm house, fetch them one after the other and bring them to the ring outside the south door.',
      done: 'They will be sown tomorrow. One of the plants is to get your call sign.'
    },
    express: {
      title: 'Night express',
      brief: 'A courier is wanted for the night: with the racing drone through the lit streets, through every gate, within two minutes.',
      done: 'Delivered before the lights turned green.'
    },
    fog: {
      title: 'In the fog',
      brief: 'Fog lies over the port, and a spare part has to reach the quay. Fly from light to light and set the crate down in the ring.',
      done: 'Nobody saw you coming, but everybody is glad that you did.'
    },
    charge: {
      title: 'Blasting master',
      brief: 'One block of rock is still in the way in the quarry; it is marked with a red X. Nobody works there today. Set the charge down beside it, fly at least 45 metres away and press the button.',
      done: 'It is gravel now. From a safe distance it was even pretty.'
    },
    relic: {
      title: 'An old find',
      brief: 'At the building site something from long ago has turned up. The experts have cleared the area and say: it may be moved, but gently. Carry it on the rope into the ring of blocks, fly away and blow it up there.',
      done: 'A thump, a cloud, and work on the site can go on. Thank you for your steady hand.'
    },
    supplies: {
      title: 'A hold full of crates',
      brief: 'The quarry needs supplies for the whole week. The transport plane has four crates in its hold. Fly in through the cut in the hill and drop all four inside the ring, in one run or in several.',
      done: 'Four parachutes at once: the whole quarry would have clapped.'
    },
    mast: {
      title: 'Three floors up',
      brief: 'A radio mast is being fitted out: a crate for the first floor, one for the second, a lamp for the top. Your crane helicopter has the winch in its frame. The wind is gusting, so take your time.',
      done: 'The lamp is lit. At night one will see it as far as the village.'
    }
  } satisfies Record<MissionId, MissionText>
};
export interface MissionText {
  readonly title: string;
  readonly brief: string;
  readonly done: string;
}
export type StoryTexts = { readonly say: { readonly [K in keyof (typeof en)['say']]: string }; readonly missions: Readonly<Record<MissionId, MissionText>> };
