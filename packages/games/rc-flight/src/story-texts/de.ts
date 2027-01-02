import type { StoryTexts } from './en';

export const de: StoryTexts = {
  say: {
    missions: 'Missionen',
    number: 'Mission {n}',
    done: 'erledigt',
    open: 'offen',
    locked: 'gesperrt',
    progress: '{n} von {count} Missionen erledigt',
    unlock: 'Jede Mission öffnet sich, wenn die davor erledigt ist.',
    planes: 'Fluggerät für diese Mission',
    limit: 'Zeitlimit: {time}',
    limitEased: 'Zeitlimit: {time}, mehr als am Anfang',
    step: 'Aufgabe {n}/{count}',
    far: '{far}\u00a0m',
    left: 'noch {time}',
    reach: 'Flieg in die Lichtsäule.',
    low: 'Flieg tiefer als {away}\u00a0m durch die Lichtsäule.',
    land: 'Lande im Ring und bleib stehen.',
    takeWinch: 'Schwebe über der Last, „{rope}“, dann „{take}“.',
    takeClamp: 'Geh langsam genau über der Last tiefer, dann „{take}“.',
    drop: '„{release}“ kurz vor dem Ring: Der Fallschirm bringt die Last hinunter.',
    lowerWinch: 'Schwebe über dem Ring, „{rope}“, und „{release}“, sobald die Last steht.',
    lowerClamp: 'Setz im Ring auf, dann „{release}“.',
    takeFrame: 'Geh genau über dem Modul tiefer, dann „{take}“.',
    lowerFrame: 'Geh im Ring ganz tief, dann „{release}“: Das Modul bleibt stehen.',
    fly: 'Durch die Tore, eines nach dem anderen.',
    crash: 'Stürz in den Ring, mit Absicht.',
    away: 'Entfern dich mindestens {away}\u00a0m davon.',
    blast: 'Weit genug weg: „{blast}“.',
    blasted: 'Jetzt schau zu.',
    crew: 'Jetzt fliegst du: {name}.',
    falls: 'Die Last ist auf dem Weg nach unten.',
    astray: 'Das war daneben. Du bekommst gleich eine neue Last.',
    film: 'Halte die Nase auf das Ziel: {percent}\u00a0%',
    fill: 'Schwebe dicht über dem Wasser, bis der Tank voll ist.',
    follow: 'Bleib höchstens {away}\u00a0m entfernt, Nase zum Ziel: {percent}\u00a0%',
    skim: 'Flieg tief über das Wasser, bis der Tank voll ist.',
    pour: 'Über dem Feuer: „{pour}“.',
    parts: '{n} von {count} geschafft',
    stepDone: 'Aufgabe erledigt.',
    won: 'Mission erfüllt',
    late: 'Die Zeit ist um',
    lateAbout: 'Nichts ist verloren. Versuch es, so oft du magst.',
    lateEased: 'Nichts ist verloren. Beim nächsten Mal hast du mehr Zeit.',
    next: 'Nächste Mission: {name}',
    all: 'Das waren alle Missionen. Du kannst jede noch einmal fliegen.',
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
    },
    snow: {
      title: 'Eingeschneit',
      brief: 'Die Hütte auf dem Bergrücken ist eingeschneit und braucht Medizin. Flieg an der Lichtsäule am Hang vorbei und lass die Kiste dann im Ring neben der Hütte hinab. Es schneit, und der Wind ist böig.',
      done: 'Der Ofen ist warm, die Medizin ist da, und sie winken mit einem roten Schal.'
    },
    modules: {
      title: 'Eine Maschine, drei Berufe',
      brief: 'Dein Kranhubschrauber trägt eine Box, aber dieser Auftrag braucht eine Winde. Setz die Box im Ring ab, nimm das Windenmodul in den Rahmen und heb damit die Kiste auf das Schiff.',
      done: 'Drei Berufe in einer Maschine. Das merkt man sich im Hafen.'
    },
    walkway: {
      title: 'Ein Steg aus drei Balken',
      brief: 'Über dem Fluss soll ein kurzer Steg entstehen. Leg drei Balken auf ihre Schwellen, jeden in seinen Ring, einen nach dem anderen.',
      done: 'Er passt. Die Ersten spazieren schon darüber.'
    },
    cavern: {
      title: 'Licht für die Höhle',
      brief: 'Zwei Lager von Höhlenforschern brauchen Lampen. Trag eine in die erste Halle und eine in die Halle der Kristalle. Lampen sind zerbrechlich, und die Höhle ist eng.',
      done: 'Jetzt sehen sie, was sie die ganze Zeit aufgeschrieben haben.'
    },
    crash: {
      title: 'Crashtest',
      brief: 'Ein Hersteller von Schaumstoffblöcken will wissen, was sie aushalten. Flieg eine Runde durch die Lichtsäule und dann geradewegs in die Wand. Ausnahmsweise ist das der Auftrag. Niemand ist in der Nähe.',
      done: 'Die Blöcke haben gehalten. Das Flugzeug auch, mehr oder weniger.'
    },
    roof: {
      title: 'Ein Garten auf dem Dach',
      brief: 'Das Dach mit den Ringen soll grün werden. Zwei Pflanzkübel stehen auf dem Gehweg. Bring beide hinauf und setz sie sanft ab.',
      done: 'Der erste Garten der Straße mit Blick über alle anderen.'
    },
    smoke: {
      title: 'Rauch am Hang',
      brief: 'Über der Klippe brennt an zwei Stellen trockenes Gras. Flieg mit dem Löschflugzeug tief über das Meer, bis der Tank voll ist, und wirf das Wasser auf den Rauch. Du hast sechs Minuten.',
      done: 'Beide sind aus, bevor der Wind gedreht hat. Gut geflogen.'
    },
    relay: {
      title: 'Zwei Maschinen, ein Paket',
      brief: 'Ein Paket von weit her. Bring es mit dem Riesenflugboot und wassere in der Bucht vor der Plattform. Dort übernimmt der Seehubschrauber und trägt es zum Museumsschiff.',
      done: 'Vom Flügel zum Rotor, und niemand hat nasse Füße bekommen.'
    },
    seeds: {
      title: 'Seltene Samen',
      brief: 'Zwei Pakete mit seltenen Samen stehen zwischen den Palmen. Flieg durch eine Tür ins Palmenhaus, hol sie nacheinander und bring sie zum Ring vor der Südtür.',
      done: 'Morgen werden sie gesät. Eine der Pflanzen soll dein Rufzeichen bekommen.'
    },
    express: {
      title: 'Nachtexpress',
      brief: 'Für die Nacht wird ein Kurier gesucht: mit der Renndrohne durch die beleuchteten Straßen, durch jedes Tor, in höchstens zwei Minuten.',
      done: 'Zugestellt, noch bevor die Ampel grün wurde.'
    },
    fog: {
      title: 'Im Nebel',
      brief: 'Über dem Hafen liegt Nebel, und ein Ersatzteil muss zum Kai. Flieg von Licht zu Licht und setz die Kiste im Ring ab.',
      done: 'Niemand hat dich kommen sehen, aber alle sind froh, dass du da bist.'
    },
    charge: {
      title: 'Sprengmeister',
      brief: 'Ein Felsblock steht im Steinbruch noch im Weg, er trägt ein rotes X. Heute arbeitet dort niemand. Setz die Ladung daneben ab, flieg mindestens 45 Meter weg und drück den Knopf.',
      done: 'Jetzt ist er Schotter. Aus sicherer Entfernung war es sogar schön.'
    },
    relic: {
      title: 'Ein alter Fund',
      brief: 'Auf der Baustelle ist etwas aus alter Zeit aufgetaucht. Die Fachleute haben das Gelände geräumt und sagen: Man darf es bewegen, aber sanft. Trag es am Seil in den Ring aus Blöcken, flieg weg und spreng es dort.',
      done: 'Ein Rums, eine Wolke, und auf der Baustelle geht es weiter. Danke für deine ruhige Hand.'
    },
    supplies: {
      title: 'Ein Laderaum voller Kisten',
      brief: 'Der Steinbruch braucht Vorräte für die ganze Woche. Das Transportflugzeug hat vier Kisten im Laderaum. Flieg durch den Einschnitt im Hang hinein und wirf alle vier im Ring ab, in einem Anflug oder in mehreren.',
      done: 'Vier Fallschirme auf einmal: Der ganze Steinbruch hätte geklatscht.'
    },
    mast: {
      title: 'Drei Stockwerke hoch',
      brief: 'Ein Funkmast wird ausgerüstet: eine Kiste für den ersten Boden, eine für den zweiten, eine Lampe für ganz oben. Dein Kranhubschrauber hat die Winde im Rahmen. Der Wind ist böig, also lass dir Zeit.',
      done: 'Die Lampe brennt. Nachts sieht man sie bis ins Dorf.'
    },
    pharmacy: {
      title: 'Notapotheke',
      brief: 'Es ist Nacht in der Stadt, und drei Leute brauchen ihre Medizin. Jeder von ihnen hat einen Balkon. Setz auf jedem der drei ein Päckchen ab, so leise du kannst.',
      done: 'Drei Lichter gehen wieder aus. Schlaft gut und werdet bald gesund.'
    },
    rooffire: {
      title: 'Feuer auf dem Dach',
      brief: 'Auf dem Dach des alten Lagerhauses brennt es an zwei Stellen. Drinnen ist niemand. Füll den Tank am Teich im Park und lösch beide, bevor sie zusammenwachsen. Du hast fünf Minuten.',
      done: 'Beide sind aus, und das Dach hat gehalten. Die Feuerwehr grüßt mit der Leiter.'
    },
    parade: {
      title: 'Live-Bilder',
      brief: 'Der Festzug übt, und der Lokalsender will ihn zeigen. Zuerst ein Bild von der Rathausuhr, dann bleib bei der Sonne auf dem ersten Wagen und beim Drachen auf dem letzten.',
      done: 'Der Drache hat gewinkt. So sah es jedenfalls auf dem Bildschirm aus.'
    },
    storm: {
      title: 'Sturmwarnung',
      brief: 'Ein Sturm zieht auf, und am Leuchtturm ist das Funkgerät ausgefallen. Sieh zuerst in der Bucht nach: Sind alle Boote drin? Bring dann das neue Funkgerät und lande auf der Wiese, bevor die Böen zu stark werden.',
      done: 'Alle Boote sind im Hafen, und der Leuchtturm ist wieder zu hören. Jetzt darf es stürmen.'
    },
    power: {
      title: 'Strom für das Krankenhaus',
      brief: 'Das Krankenhaus braucht ein zweites Notstromaggregat, und die Straße ist zu schmal dafür. Wirf es aus dem schweren Transportflugzeug über dem Stadion ab. Von dort bringt es der Kranhubschrauber auf das Dach.',
      done: 'Das Licht flackert einmal und bleibt an. Das war die schwerste Last bisher.'
    },
    fireworks: {
      title: 'Feuerwerk über der Burg',
      brief: 'Rund um die Burg stehen sechs Feuerwerksbatterien, und deine Renndrohne trägt den Zünder. Flieg tief über jede von ihnen, eine nach der anderen. Niemand ist in der Nähe, und du hast drei Minuten.',
      done: 'Man konnte es in drei Tälern sehen. Nächstes Jahr wieder, sagen sie.'
    },
    finale: {
      title: 'Der lange Tag',
      brief: 'Die Stadt feiert, und du wirst überall gebraucht: ein Paket für das Stadion, brennendes trockenes Gras am Stadtrand, Bilder vom Festzug. Am Abend ist noch etwas auf den Marktplatz zu bringen.',
      done: 'Im Paket lag der Schlüssel der Stadt. Er ist für dich: Danke für jeden einzelnen Flug.'
    }
  }
};
