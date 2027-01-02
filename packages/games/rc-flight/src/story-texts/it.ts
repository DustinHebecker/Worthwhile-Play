import type { StoryTexts } from './en';

export const it: StoryTexts = {
  say: {
    missions: 'Missioni',
    number: 'Missione {n}',
    done: 'compiuta',
    open: 'aperta',
    locked: 'bloccata',
    progress: '{n} missioni compiute su {count}',
    unlock: 'Ogni missione si apre quando la precedente è compiuta.',
    planes: 'Velivolo per questa missione',
    limit: 'Tempo limite: {time}',
    limitEased: 'Tempo limite: {time}, più che all’inizio',
    step: 'Compito {n}/{count}',
    far: '{far}\u00a0m',
    left: 'ancora {time}',
    reach: 'Vola dentro la colonna di luce.',
    low: 'Attraversa la colonna di luce sotto i {away}\u00a0m.',
    land: 'Atterra dentro l’anello e resta fermo.',
    takeWinch: 'Resta sospeso sopra il carico, «{rope}», poi «{take}».',
    takeClamp: 'Scendi piano proprio sopra il carico, poi «{take}».',
    drop: '«{release}» poco prima dell’anello: il paracadute porta giù il carico.',
    lowerWinch: 'Resta sospeso sopra l’anello, «{rope}», e «{release}» quando il carico è a terra.',
    lowerClamp: 'Posati dentro l’anello, poi «{release}».',
    takeFrame: 'Scendi proprio sopra il modulo, poi «{take}».',
    lowerFrame: 'Scendi fino quasi a terra dentro l’anello, poi «{release}» il modulo.',
    fly: 'Attraverso le porte, una dopo l’altra.',
    crash: 'Schiantati nell’anello, apposta.',
    away: 'Allontanati di almeno {away}\u00a0m.',
    blast: 'Abbastanza lontano: «{blast}».',
    blasted: 'Ora guarda.',
    crew: 'Ora piloti: {name}.',
    falls: 'Il carico sta scendendo.',
    astray: 'È caduto fuori dall’anello. Ricevi subito un nuovo carico.',
    film: 'Tieni il muso sull’obiettivo: {percent}\u00a0%',
    fill: 'Resta sospeso appena sopra l’acqua finché il serbatoio è pieno.',
    follow: 'Resta entro {away}\u00a0m, muso verso l’obiettivo: {percent}\u00a0%',
    skim: 'Vola basso sull’acqua finché il serbatoio è pieno.',
    pour: 'Sopra il fuoco: «{pour}».',
    parts: '{n} su {count} fatti',
    stepDone: 'Compito svolto.',
    won: 'Missione compiuta',
    late: 'Tempo scaduto',
    lateAbout: 'Nulla è perduto. Riprova quante volte vuoi.',
    lateEased: 'Nulla è perduto. La prossima volta avrai più tempo.',
    next: 'Prossima missione: {name}',
    all: 'Queste erano tutte le missioni. Puoi rifarle quando vuoi.',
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
    },
    snow: {
      title: 'Isolati dalla neve',
      brief: 'La baita sul crinale è isolata dalla neve e ha bisogno di medicine. Passa per la colonna di luce sul pendio, poi cala la cassetta nell’anello accanto alla baita. Nevica e il vento è a raffiche.',
      done: 'La stufa è calda, le medicine ci sono, e salutano con una sciarpa rossa.'
    },
    modules: {
      title: 'Una macchina, tre mestieri',
      brief: 'Il tuo elicottero gru porta un cassone, ma questo lavoro vuole un verricello. Posa il cassone nell’anello, prendi il modulo del verricello nel telaio e con quello solleva la cassa sulla nave.',
      done: 'Tre mestieri in una macchina. Al porto se lo ricorderanno.'
    },
    walkway: {
      title: 'Una passerella di tre travi',
      brief: 'Sopra il fiume deve nascere una breve passerella. Posa tre travi sulle loro traversine, ognuna nel suo anello, una dopo l’altra.',
      done: 'Ci sta. I primi passeggiano già.'
    },
    cavern: {
      title: 'Luce per la grotta',
      brief: 'Due campi di speleologi hanno bisogno di lampade. Portane una nella prima sala e una nella sala dei cristalli. Le lampade sono fragili e la grotta è stretta.',
      done: 'Ora vedono quello che hanno annotato per tutto il tempo.'
    },
    crash: {
      title: 'Prova d’urto',
      brief: 'Un produttore di blocchi di gommapiuma vuole sapere quanto reggono. Fai un giro attraverso la colonna di luce e poi vola dritto contro il muro. Per una volta l’incarico è questo. Non c’è nessuno vicino.',
      done: 'I blocchi hanno retto. Anche l’aereo, più o meno.'
    },
    roof: {
      title: 'Un giardino sul tetto',
      brief: 'Il tetto con gli anelli deve diventare verde. Due vasi stanno sul marciapiede. Portali su entrambi e posali con dolcezza.',
      done: 'Il primo giardino della strada con vista su tutti gli altri.'
    },
    smoke: {
      title: 'Fumo sul pendio',
      brief: 'Sopra la scogliera brucia erba secca in due punti. Vola con l’aereo antincendio basso sul mare finché il serbatoio è pieno e sgancia l’acqua sul fumo. Hai sei minuti.',
      done: 'Spenti entrambi prima che il vento girasse. Bel volo.'
    },
    relay: {
      title: 'Due velivoli, un pacco',
      brief: 'Un pacco che viene da lontano. Portalo con l’idrovolante gigante e posati nella baia davanti alla piattaforma. Lì subentra l’elicottero marino e lo porta alla nave museo.',
      done: 'Dall’ala al rotore, e nessuno si è bagnato i piedi.'
    },
    seeds: {
      title: 'Semi rari',
      brief: 'Due pacchi di semi rari stanno tra le palme. Entra da una porta della serra, prendili uno dopo l’altro e portali all’anello davanti alla porta sud.',
      done: 'Domani si semina. Una delle piante avrà il tuo nominativo.'
    },
    express: {
      title: 'Espresso notturno',
      brief: 'Cercasi corriere per la notte: con il drone da corsa per le strade illuminate, attraverso ogni porta, in due minuti al massimo.',
      done: 'Consegnato prima che il semaforo diventasse verde.'
    },
    fog: {
      title: 'Nella nebbia',
      brief: 'Sul porto c’è nebbia, e un pezzo di ricambio deve arrivare alla banchina. Vola di luce in luce e posa la cassa nell’anello.',
      done: 'Nessuno ti ha visto arrivare, ma tutti sono contenti che tu sia qui.'
    },
    charge: {
      title: 'Mastro delle mine',
      brief: 'Nella cava un blocco di roccia è ancora d’intralcio; porta una X rossa. Oggi lì non lavora nessuno. Posa la carica accanto, allontanati di almeno 45 metri e premi il pulsante.',
      done: 'Ora è ghiaia. Da distanza di sicurezza è stato perfino bello.'
    },
    relic: {
      title: 'Un vecchio ritrovamento',
      brief: 'Nel cantiere è spuntato qualcosa di molto tempo fa. Gli esperti hanno sgomberato l’area e dicono: si può spostare, ma con dolcezza. Portalo con il cavo nel cerchio di blocchi, allontanati e fallo brillare lì.',
      done: 'Un tonfo, una nuvola, e il cantiere può ripartire. Grazie per la tua mano ferma.'
    },
    supplies: {
      title: 'Una stiva piena di casse',
      brief: 'Alla cava servono provviste per tutta la settimana. L’aereo da trasporto ha quattro casse nella stiva. Entra dal taglio nella collina e sganciale tutte e quattro nell’anello, in un passaggio o in più.',
      done: 'Quattro paracadute insieme: tutta la cava avrebbe applaudito.'
    },
    mast: {
      title: 'Tre piani più su',
      brief: 'Si attrezza un traliccio radio: una cassa per il primo piano, una per il secondo, una lampada per la cima. Il tuo elicottero gru ha il verricello nel telaio. Il vento è a raffiche, quindi fai con calma.',
      done: 'La lampada è accesa. Di notte la si vedrà fino al paese.'
    },
    pharmacy: {
      title: 'Farmacia di turno',
      brief: 'È notte nella cittadina e tre persone hanno bisogno delle loro medicine. Ognuna ha un balcone. Posa un pacchetto su ciascuno dei tre, più piano che puoi.',
      done: 'Tre luci si spengono di nuovo. Dormite bene e guarite presto.'
    },
    rooffire: {
      title: 'Fuoco sul tetto',
      brief: 'Il tetto del vecchio magazzino brucia in due punti. Dentro non c’è nessuno. Riempi il serbatoio al laghetto del parco e spegnili entrambi prima che si uniscano. Hai cinque minuti.',
      done: 'Sono spenti entrambi e il tetto ha retto. I vigili del fuoco salutano con la scala.'
    },
    parade: {
      title: 'Immagini in diretta',
      brief: 'La sfilata fa le prove e l’emittente locale vuole mostrarla. Prima un’immagine dell’orologio del municipio, poi resta con il sole sul primo carro e con il drago sull’ultimo.',
      done: 'Il drago ha salutato. Almeno così sembrava sullo schermo.'
    },
    storm: {
      title: 'Avviso di tempesta',
      brief: 'Arriva una tempesta e la radio del faro è guasta. Guarda prima nella baia: le barche sono tutte rientrate? Poi porta la radio nuova e atterra sul prato prima che le raffiche diventino troppo forti.',
      done: 'Tutte le barche sono in porto e il faro si sente di nuovo. Ora soffi pure.'
    },
    power: {
      title: 'Corrente per l’ospedale',
      brief: 'L’ospedale ha bisogno di un secondo generatore e la strada è troppo stretta. Sgancialo dall’aereo da trasporto pesante sopra lo stadio. Da lì l’elicottero gru lo porta sul tetto.',
      done: 'La luce trema una volta e resta accesa. Era il carico più pesante finora.'
    },
    fireworks: {
      title: 'Fuochi d’artificio sul castello',
      brief: 'Intorno al castello ci sono sei batterie di fuochi d’artificio e il tuo drone da corsa porta l’accenditore. Passa basso sopra ognuna, una dopo l’altra. Non c’è nessuno vicino e hai tre minuti.',
      done: 'Si sono visti in tre valli. L’anno prossimo di nuovo, dicono.'
    },
    finale: {
      title: 'La lunga giornata',
      brief: 'La cittadina è in festa e servi dappertutto: un pacco per lo stadio, erba secca che brucia ai margini della città, immagini della sfilata. La sera c’è ancora qualcosa da portare in piazza.',
      done: 'Nel pacco c’era la chiave della città. È per te: grazie per ogni singolo volo.'
    }
  }
};
