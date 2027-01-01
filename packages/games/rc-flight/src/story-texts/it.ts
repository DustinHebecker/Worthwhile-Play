import type { StoryTexts } from './en';

export const it: StoryTexts = {
  say: {
    missions: 'Missioni',
    number: 'Missione {n}',
    done: 'compiuta',
    open: 'aperta',
    locked: 'bloccata',
    progress: '{n} missioni compiute su {count}',
    unlock: 'Ogni missione si apre quando la precedente è compiuta. Altre missioni seguiranno.',
    planes: 'Velivolo per questa missione',
    limit: 'Tempo limite: {time}',
    limitEased: 'Tempo limite: {time}, più che all’inizio',
    step: 'Compito {n}/{count}',
    far: '{far}\u00a0m',
    left: 'ancora {time}',
    reach: 'Vola dentro la colonna di luce.',
    land: 'Atterra dentro l’anello e resta fermo.',
    takeWinch: 'Resta sospeso sopra il carico, «{rope}», poi «{take}».',
    takeClamp: 'Scendi piano proprio sopra il carico, poi «{take}».',
    drop: '«{release}» poco prima dell’anello: il paracadute porta giù il carico.',
    lowerWinch: 'Resta sospeso sopra l’anello, «{rope}», e «{release}» quando il carico è a terra.',
    lowerClamp: 'Posati dentro l’anello, poi «{release}».',
    falls: 'Il carico sta scendendo.',
    astray: 'È caduto fuori dall’anello. Ricevi subito un nuovo carico.',
    film: 'Tieni il muso sull’obiettivo: {percent}\u00a0%',
    fill: 'Resta sospeso appena sopra l’acqua finché il serbatoio è pieno.',
    pour: 'Sopra il fuoco: «{pour}».',
    parts: '{n} su {count} fatti',
    stepDone: 'Compito svolto.',
    won: 'Missione compiuta',
    late: 'Tempo scaduto',
    lateAbout: 'Nulla è perduto. Riprova quante volte vuoi.',
    lateEased: 'Nulla è perduto. La prossima volta avrai più tempo.',
    next: 'Prossima missione: {name}',
    all: 'Queste erano tutte le missioni finora. Altre seguiranno.',
    unsaved: 'Non è stato possibile salvare i tuoi progressi su questo dispositivo.'
  },
  missions: {
    parcel: {
      title: 'Il primo pacco',
      brief: 'Il tuo primo incarico da pilota di modelli: un pacco per il paese al di là del fiume. È già nella stiva. Fai un giro sopra i ponti per conoscere l’aereo, poi sgancialo sopra l’anello. Ha un paracadute tutto suo.',
      done: 'Il pacco è arrivato, e la voce corre: qui c’è qualcuno che consegna.'
    },
    pizza: {
      title: 'Pizza per due terrazze',
      brief: 'Due terrazze sopra il fiume hanno ordinato. Posa il drone con telecamera accanto all’ombrellone e lascia la scatola, poi via verso la seconda.',
      done: 'Ancora calda, scrivono. Si parla già del dolce.'
    },
    fetch: {
      title: 'Dimenticato in fabbrica',
      brief: 'Tra i capannoni della fabbrica è rimasto un pacco. Stavolta prendilo tu e portalo all’anello dall’altra parte del piazzale.',
      done: 'Trovato e consegnato. Anche il ritiro funziona.'
    },
    photo: {
      title: 'Un ritratto del faro',
      brief: 'L’ufficio del porto ha bisogno di foto del faro da due lati. Entra nella colonna di luce, gira il muso verso la torre e tienilo lì finché la foto è fatta.',
      done: 'Nitide da entrambi i lati. Una finirà appesa in ufficio.'
    },
    medicine: {
      title: 'Medicine, e in fretta',
      brief: 'Dietro la scogliera qualcuno aspetta delle medicine, e la strada è chiusa. Prima attraverso la colonna di luce che segna la via, poi lo sgancio sopra l’anello. Stavolta il tempo corre.',
      done: 'Sono arrivate in tempo. Grazie, dicono, e lo pensano davvero.'
    },
    bulb: {
      title: 'Una lampadina per il faro',
      brief: 'La lampada è spenta e si fa sera. Cala la lampadina sulla piattaforma della galleria, poi vola alla colonna di luce e fai una foto della torre per chi custodisce il faro.',
      done: 'Il faro è di nuovo pronto per la notte.'
    },
    cargo: {
      title: 'Due casse dalla nave',
      brief: 'La gru della nave è in riparazione. Prendi le due casse dal ponte con il verricello e posale nell’anello sulla banchina.',
      done: 'Le due casse sono a terra, e la nave può salpare in orario.'
    },
    drill: {
      title: 'Esercitazione antincendio',
      brief: 'I vigili del fuoco si esercitano con due bracieri. Riempi il serbatoio nel fiume, spegni il primo, riempi di nuovo e spegni il secondo.',
      done: 'Sono spenti tutti e due. I vigili del fuoco si segnano il tuo numero.'
    },
    mail: {
      title: 'Posta per la nave museo',
      brief: 'Posta per la vecchia portaerei, e il vento è a raffiche. Atterra sul ponte, prendi a bordo la risposta e riportala alla piattaforma in mare.',
      done: 'Atterrare su una nave tra le raffiche: non è da tutti.'
    },
    show: {
      title: 'La sera prima del luna park',
      brief: 'Il luna park apre domani e vuole foto al crepuscolo: prima la ruota panoramica, poi il treno delle montagne russe in corsa.',
      done: 'Le foto sono già sui manifesti.'
    },
    buoy: {
      title: 'La boa fuggitiva',
      brief: 'Una boa si è staccata e galleggia accanto alla nave museo. Ripescala con il verricello e posala nell’anello sul ponte.',
      done: 'La boa è tornata. Le serve solo una catena nuova.'
    },
    baskets: {
      title: 'Tre pacchi intorno al castello',
      brief: 'Provviste per tre accampamenti intorno al castello in rovina. Sgancia un pacco sopra ogni anello, uno dopo l’altro. Attenzione alle torri.',
      done: 'Tutti e tre gli accampamenti sono riforniti. Ora ti conoscono anche nella valle vicina.'
    }
  }
};
