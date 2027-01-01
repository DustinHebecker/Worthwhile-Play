import type { StoryTexts } from './en';

export const de: StoryTexts = {
  say: {
    missions: 'Missionen',
    number: 'Mission {n}',
    done: 'erledigt',
    open: 'offen',
    locked: 'gesperrt',
    progress: '{n} von {count} Missionen erledigt',
    unlock: 'Jede Mission öffnet sich, wenn die davor erledigt ist. Weitere Missionen folgen.',
    planes: 'Fluggerät für diese Mission',
    limit: 'Zeitlimit: {time}',
    limitEased: 'Zeitlimit: {time}, mehr als am Anfang',
    step: 'Aufgabe {n}/{count}',
    far: '{far}\u00a0m',
    left: 'noch {time}',
    reach: 'Flieg in die Lichtsäule.',
    land: 'Lande im Ring und bleib stehen.',
    takeWinch: 'Schwebe über der Last, „{rope}“, dann „{take}“.',
    takeClamp: 'Geh langsam genau über der Last tiefer, dann „{take}“.',
    drop: '„{release}“ kurz vor dem Ring: Der Fallschirm bringt die Last hinunter.',
    lowerWinch: 'Schwebe über dem Ring, „{rope}“, und „{release}“, sobald die Last steht.',
    lowerClamp: 'Setz im Ring auf, dann „{release}“.',
    falls: 'Die Last ist auf dem Weg nach unten.',
    astray: 'Das war daneben. Du bekommst gleich eine neue Last.',
    film: 'Halte die Nase auf das Ziel: {percent}\u00a0%',
    fill: 'Schwebe dicht über dem Wasser, bis der Tank voll ist.',
    pour: 'Über dem Feuer: „{pour}“.',
    parts: '{n} von {count} geschafft',
    stepDone: 'Aufgabe erledigt.',
    won: 'Mission erfüllt',
    late: 'Die Zeit ist um',
    lateAbout: 'Nichts ist verloren. Versuch es, so oft du magst.',
    lateEased: 'Nichts ist verloren. Beim nächsten Mal hast du mehr Zeit.',
    next: 'Nächste Mission: {name}',
    all: 'Das waren alle Missionen bisher. Weitere folgen.',
    unsaved: 'Dein Fortschritt ließ sich auf diesem Gerät nicht speichern.'
  },
  missions: {
    parcel: {
      title: 'Das erste Paket',
      brief: 'Dein erster Auftrag als Modellpilot: ein Paket für das Dorf jenseits des Flusses. Es liegt schon in der Luke. Flieg eine Runde über die Brücken, um das Flugzeug kennenzulernen, und wirf es dann über dem Ring ab. Es hat einen eigenen Fallschirm.',
      done: 'Das Paket ist da, und es spricht sich herum: Hier ist jemand, der liefert.'
    },
    pizza: {
      title: 'Pizza für zwei Terrassen',
      brief: 'Zwei Terrassen über dem Fluss haben bestellt. Setz die Kameradrohne neben dem Sonnenschirm auf und lass den Karton los, dann weiter zur zweiten.',
      done: 'Noch heiß, schreiben sie. Von Nachtisch ist auch schon die Rede.'
    },
    fetch: {
      title: 'In der Fabrik vergessen',
      brief: 'Zwischen den Fabrikhallen ist ein Paket liegen geblieben. Hol es diesmal selbst ab und bring es zum Ring am anderen Ende des Hofs.',
      done: 'Gefunden und geliefert. Abholen klappt also auch.'
    },
    photo: {
      title: 'Ein Porträt des Leuchtturms',
      brief: 'Das Hafenamt braucht Bilder des Leuchtturms von zwei Seiten. Flieg in die Lichtsäule, dreh die Nase zum Turm und halte sie dort, bis das Bild im Kasten ist.',
      done: 'Scharf von beiden Seiten. Eines kommt im Amt an die Wand.'
    },
    medicine: {
      title: 'Medizin, und zwar schnell',
      brief: 'Hinter der Klippe wartet jemand auf Medizin, und die Straße ist gesperrt. Zuerst durch die Lichtsäule, die den Weg markiert, dann Abwurf über dem Ring. Diesmal läuft die Uhr.',
      done: 'Sie kam rechtzeitig an. Danke, sagen sie, und meinen es so.'
    },
    bulb: {
      title: 'Eine Glühbirne für den Leuchtturm',
      brief: 'Die Lampe ist dunkel, und es wird Abend. Lass die Birne auf die Plattform an der Galerie hinab, flieg dann zur Lichtsäule und mach ein Bild vom Turm für den Leuchtturmwärter.',
      done: 'Der Leuchtturm ist wieder bereit für die Nacht.'
    },
    cargo: {
      title: 'Zwei Kisten vom Schiff',
      brief: 'Der Bordkran des Schiffs wird repariert. Hol beide Kisten mit der Seilwinde vom Deck und setz sie im Ring auf dem Kai ab.',
      done: 'Beide Kisten sind an Land, und das Schiff kann pünktlich ablegen.'
    },
    drill: {
      title: 'Löschübung',
      brief: 'Die Feuerwehr übt mit zwei Feuerschalen. Füll den Tank am Fluss, lösch die erste, tank noch einmal nach und lösch die zweite.',
      done: 'Beide sind aus. Die Feuerwehr notiert sich deine Nummer.'
    },
    mail: {
      title: 'Post für das Museumsschiff',
      brief: 'Post für den alten Flugzeugträger, und der Wind ist böig. Lande auf dem Deck, nimm die Antwort an Bord und flieg sie zurück zur Plattform im Meer.',
      done: 'Bei Böen auf einem Schiff gelandet: Das kann nicht jeder.'
    },
    show: {
      title: 'Am Abend vor dem Jahrmarkt',
      brief: 'Morgen öffnet der Jahrmarkt und wünscht sich Bilder in der Dämmerung: zuerst das Riesenrad, dann den Zug der Achterbahn in voller Fahrt.',
      done: 'Die Bilder sind schon auf den Plakaten.'
    },
    buoy: {
      title: 'Die ausgerissene Boje',
      brief: 'Eine Boje hat sich losgerissen und treibt neben dem Museumsschiff. Fisch sie mit der Seilwinde aus dem Wasser und setz sie im Ring auf dem Deck ab.',
      done: 'Die Boje ist zurück. Sie braucht nur eine neue Kette.'
    },
    baskets: {
      title: 'Drei Pakete rund um die Burg',
      brief: 'Vorräte für drei Zeltlager rund um die Burgruine. Wirf über jedem Ring ein Paket ab, eins nach dem anderen. Achte auf die Türme.',
      done: 'Alle drei Lager sind versorgt. Im nächsten Tal kennt man dich nun auch.'
    }
  }
};
