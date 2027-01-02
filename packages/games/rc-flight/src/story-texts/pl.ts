import type { StoryTexts } from './en';

export const pl: StoryTexts = {
  say: {
    missions: 'Misje',
    number: 'Misja {n}',
    done: 'wykonana',
    open: 'otwarta',
    locked: 'zablokowana',
    progress: 'Wykonane misje: {n} z {count}',
    unlock: 'Każda misja otwiera się po ukończeniu poprzedniej.',
    planes: 'Maszyna do tej misji',
    limit: 'Limit czasu: {time}',
    limitEased: 'Limit czasu: {time}, więcej niż na początku',
    step: 'Zadanie {n}/{count}',
    far: '{far}\u00a0m',
    left: 'zostało {time}',
    reach: 'Wleć w słup światła.',
    low: 'Przeleć przez słup światła niżej niż {away}\u00a0m.',
    land: 'Wyląduj w pierścieniu i zatrzymaj się.',
    takeWinch: 'Zawiśnij nad ładunkiem, „{rope}”, potem „{take}”.',
    takeClamp: 'Zejdź powoli tuż nad ładunek, potem „{take}”.',
    drop: '„{release}” tuż przed pierścieniem: spadochron sprowadzi ładunek na dół.',
    lowerWinch: 'Zawiśnij nad pierścieniem, „{rope}”, i „{release}”, gdy ładunek stanie.',
    lowerClamp: 'Usiądź w pierścieniu, potem „{release}”.',
    takeFrame: 'Zejdź dokładnie nad moduł, potem „{take}”.',
    lowerFrame: 'Zejdź w pierścieniu tuż nad ziemię, potem „{release}” moduł.',
    fly: 'Przez bramki, jedną po drugiej.',
    crash: 'Rozbij się w pierścieniu, celowo.',
    away: 'Oddal się o co najmniej {away}\u00a0m.',
    blast: 'Wystarczająco daleko: „{blast}”.',
    blasted: 'Teraz patrz.',
    crew: 'Teraz lecisz: {name}.',
    falls: 'Ładunek opada.',
    astray: 'To było obok pierścienia. Zaraz dostaniesz nowy ładunek.',
    film: 'Trzymaj nos na celu: {percent}\u00a0%',
    fill: 'Wiś tuż nad wodą, aż zbiornik będzie pełny.',
    follow: 'Trzymaj się do {away}\u00a0m od celu, nosem do niego: {percent}\u00a0%',
    skim: 'Leć nisko nad wodą, aż zbiornik będzie pełny.',
    pour: 'Nad ogniem: „{pour}”.',
    parts: 'Gotowe: {n} z {count}',
    stepDone: 'Zadanie wykonane.',
    won: 'Misja wykonana',
    late: 'Czas minął',
    lateAbout: 'Nic nie przepadło. Próbuj tak często, jak chcesz.',
    lateEased: 'Nic nie przepadło. Następnym razem będzie więcej czasu.',
    next: 'Następna misja: {name}',
    all: 'To były wszystkie misje. Każdą możesz polecieć jeszcze raz.',
    unsaved: 'Nie udało się zapisać postępu na tym urządzeniu.'
  },
  missions: {
    parcel: {
      title: 'Pierwsza paczka',
      brief: 'Pierwsze zlecenie dla pilota modeli: paczka dla wsi po drugiej stronie rzeki. Jest już w luku. Zrób rundę nad mostami, żeby poznać samolot, a potem zrzuć ją nad pierścieniem. Ma własny spadochron.',
      done: 'Paczka dotarła i wieść się niesie: ktoś tu dostarcza.'
    },
    pizza: {
      title: 'Pizza na dwa tarasy',
      brief: 'Dwa tarasy nad rzeką złożyły zamówienie. Posadź drona z kamerą obok parasola i puść pudełko, a potem leć do drugiego.',
      done: 'Jeszcze gorąca, piszą. Mówi się już o deserze.'
    },
    fetch: {
      title: 'Zapomniane w fabryce',
      brief: 'Między halami fabryki została paczka. Tym razem odbierz ją samodzielnie i zanieś do pierścienia na drugim końcu placu.',
      done: 'Znaleziona i dostarczona. Odbieranie też wychodzi.'
    },
    photo: {
      title: 'Portret latarni',
      brief: 'Biuro portu potrzebuje zdjęć latarni z dwóch stron. Wleć w słup światła, obróć nos w stronę wieży i trzymaj go tam, aż zdjęcie będzie gotowe.',
      done: 'Ostre z obu stron. Jedno zawiśnie w biurze.'
    },
    medicine: {
      title: 'Lekarstwo, i to szybko',
      brief: 'Za klifem ktoś czeka na lekarstwo, a droga jest zamknięta. Najpierw przez słup światła, który wyznacza drogę, potem zrzut nad pierścieniem. Tym razem zegar tyka.',
      done: 'Dotarło na czas. Dziękują, i to szczerze.'
    },
    bulb: {
      title: 'Żarówka dla latarni',
      brief: 'Lampa zgasła, a nadchodzi wieczór. Opuść żarówkę na platformę przy galerii, potem leć do słupa światła i zrób zdjęcie wieży dla latarnika.',
      done: 'Latarnia znów jest gotowa na noc.'
    },
    cargo: {
      title: 'Dwie skrzynie ze statku',
      brief: 'Dźwig statku jest w naprawie. Zabierz obie skrzynie z pokładu wyciągarką i postaw je w pierścieniu na nabrzeżu.',
      done: 'Obie skrzynie są na lądzie, a statek odpłynie na czas.'
    },
    drill: {
      title: 'Ćwiczenia strażackie',
      brief: 'Strażacy ćwiczą z dwiema misami ognia. Napełnij zbiornik w rzece, ugaś pierwszą, napełnij znowu i ugaś drugą.',
      done: 'Obie zgaszone. Strażacy zapisują twój numer.'
    },
    mail: {
      title: 'Poczta dla statku-muzeum',
      brief: 'Poczta dla starego lotniskowca, a wiatr wieje porywami. Wyląduj na pokładzie, zabierz odpowiedź i odwieź ją na platformę na morzu.',
      done: 'Lądowanie na statku w porywach: nie każdy to potrafi.'
    },
    show: {
      title: 'Wieczór przed otwarciem',
      brief: 'Wesołe miasteczko otwiera się jutro i chce zdjęć o zmierzchu: najpierw diabelski młyn, potem pociąg kolejki górskiej w pełnym biegu.',
      done: 'Zdjęcia są już na plakatach.'
    },
    buoy: {
      title: 'Zbiegła boja',
      brief: 'Boja się zerwała i dryfuje obok statku-muzeum. Wyłów ją z wody wyciągarką i postaw w pierścieniu na pokładzie.',
      done: 'Boja wróciła. Potrzebuje tylko nowego łańcucha.'
    },
    baskets: {
      title: 'Trzy paczki wokół zamku',
      brief: 'Zapasy dla trzech obozów wokół ruin zamku. Zrzuć po jednej paczce nad każdym pierścieniem, jedną po drugiej. Uważaj na wieże.',
      done: 'Wszystkie trzy obozy mają zapasy. Teraz znają cię też w sąsiedniej dolinie.'
    },
    snow: {
      title: 'Zasypani śniegiem',
      brief: 'Chatę na grani zasypał śnieg i potrzebne jest lekarstwo. Przeleć przez słup światła na stoku, a potem opuść skrzynkę w pierścień obok chaty. Pada śnieg, a wiatr wieje porywami.',
      done: 'Piec jest ciepły, lekarstwo dotarło, a oni machają czerwonym szalikiem.'
    },
    modules: {
      title: 'Jedna maszyna, trzy zawody',
      brief: 'Twój śmigłowiec-dźwig niesie skrzynię ładunkową, ale tu potrzebna jest wyciągarka. Postaw skrzynię ładunkową w pierścieniu, weź moduł wyciągarki w ramę i podnieś nim skrzynkę na statek.',
      done: 'Trzy zawody w jednej maszynie. W porcie to zapamiętają.'
    },
    walkway: {
      title: 'Kładka z trzech belek',
      brief: 'Nad rzeką ma powstać krótka kładka. Połóż trzy belki na podkładach, każdą w jej pierścieniu, jedną po drugiej.',
      done: 'Pasuje. Pierwsi spacerowicze już po niej idą.'
    },
    cavern: {
      title: 'Światło dla jaskini',
      brief: 'Dwa obozy badaczy jaskiń potrzebują lamp. Zanieś jedną do pierwszej sali, a drugą do sali kryształów. Lampy są kruche, a jaskinia wąska.',
      done: 'Teraz widzą to, co przez cały czas zapisywali.'
    },
    crash: {
      title: 'Test zderzeniowy',
      brief: 'Producent bloków z pianki chce wiedzieć, ile wytrzymają. Zrób rundę przez słup światła, a potem leć prosto w ścianę. Tym razem takie jest zlecenie. Nikogo nie ma w pobliżu.',
      done: 'Bloki wytrzymały. Samolot też, mniej więcej.'
    },
    roof: {
      title: 'Ogród na dachu',
      brief: 'Dach z pierścieniami ma się zazielenić. Na chodniku stoją dwie donice. Zanieś obie na górę i postaw je łagodnie.',
      done: 'Pierwszy ogród na ulicy z widokiem na wszystkie inne.'
    },
    smoke: {
      title: 'Dym na zboczu',
      brief: 'Nad klifem w dwóch miejscach pali się sucha trawa. Leć samolotem gaśniczym nisko nad morzem, aż zbiornik będzie pełny, i zrzuć wodę na dym. Masz sześć minut.',
      done: 'Oba zgaszone, zanim wiatr się odwrócił. Dobry lot.'
    },
    relay: {
      title: 'Dwie maszyny, jedna paczka',
      brief: 'Paczka z daleka. Przywieź ją olbrzymią łodzią latającą i osiądź w zatoce przed platformą. Tam przejmuje ją śmigłowiec morski i zanosi na statek-muzeum.',
      done: 'Ze skrzydła na wirnik, i nikt nie zmoczył nóg.'
    },
    seeds: {
      title: 'Rzadkie nasiona',
      brief: 'Dwie paczki z rzadkimi nasionami stoją między palmami. Wleć drzwiami do palmiarni, zabierz je po kolei i zanieś do pierścienia przed południowymi drzwiami.',
      done: 'Jutro zostaną wysiane. Jedna z roślin dostanie twój znak wywoławczy.'
    },
    express: {
      title: 'Nocny ekspres',
      brief: 'Potrzebny kurier na noc: dronem wyścigowym przez oświetlone ulice, przez każdą bramkę, najwyżej w dwie minuty.',
      done: 'Dostarczone, zanim zapaliło się zielone.'
    },
    fog: {
      title: 'We mgle',
      brief: 'Nad portem leży mgła, a część zamienna musi trafić na nabrzeże. Leć od światła do światła i postaw skrzynkę w pierścieniu.',
      done: 'Nikt nie widział, jak nadlatujesz, ale wszyscy się cieszą, że tu jesteś.'
    },
    charge: {
      title: 'Mistrz strzałowy',
      brief: 'W kamieniołomie przeszkadza jeszcze jeden blok skalny; ma na sobie czerwony znak X. Dziś nikt tam nie pracuje. Postaw ładunek obok, odleć na co najmniej 45 metrów i naciśnij przycisk.',
      done: 'Teraz to żwir. Z bezpiecznej odległości było to nawet ładne.'
    },
    relic: {
      title: 'Stare znalezisko',
      brief: 'Na budowie znalazło się coś sprzed wielu lat. Specjaliści opróżnili teren i mówią: można to przenieść, ale łagodnie. Zanieś to na linie do kręgu z bloków, odleć i zdetonuj je tam.',
      done: 'Głuchy huk, chmura, i budowa może ruszyć dalej. Dzięki za pewną rękę.'
    },
    supplies: {
      title: 'Ładownia pełna skrzynek',
      brief: 'Kamieniołom potrzebuje zapasów na cały tydzień. Samolot transportowy ma w ładowni cztery skrzynki. Wleć przez wcięcie we wzgórzu i zrzuć wszystkie cztery w pierścień, w jednym nalocie albo w kilku.',
      done: 'Cztery spadochrony naraz: cały kamieniołom by klaskał.'
    },
    mast: {
      title: 'Trzy piętra w górę',
      brief: 'Trwa wyposażanie masztu radiowego: skrzynka na pierwszy podest, druga na drugi, lampa na sam szczyt. Twój śmigłowiec-dźwig ma wyciągarkę w ramie. Wiatr wieje porywami, więc nie spiesz się.',
      done: 'Lampa świeci. Nocą będzie ją widać aż ze wsi.'
    },
    pharmacy: {
      title: 'Nocna apteka',
      brief: 'W miasteczku jest noc, a trzy osoby potrzebują leków. Każda ma balkon. Postaw na każdym z trzech balkonów jedną paczuszkę, najciszej jak umiesz.',
      done: 'Trzy światła znów gasną. Dobranoc i szybkiego powrotu do zdrowia.'
    },
    rooffire: {
      title: 'Ogień na dachu',
      brief: 'Dach starego magazynu pali się w dwóch miejscach. W środku nikogo nie ma. Napełnij zbiornik w stawie w parku i zgaś oba ognie, zanim się połączą. Masz pięć minut.',
      done: 'Oba zgaszone, a dach wytrzymał. Straż pożarna pozdrawia drabiną.'
    },
    parade: {
      title: 'Obraz na żywo',
      brief: 'Parada ma próbę, a lokalna stacja chce ją pokazać. Najpierw ujęcie zegara na ratuszu, potem trzymaj się słońca na pierwszym wozie i smoka na ostatnim.',
      done: 'Smok pomachał. Przynajmniej tak to wyglądało na ekranie.'
    },
    storm: {
      title: 'Ostrzeżenie przed sztormem',
      brief: 'Nadciąga sztorm, a radio w latarni morskiej zamilkło. Najpierw zajrzyj do zatoki: czy wszystkie łodzie wróciły? Potem dostarcz nowe radio i wyląduj na łące, zanim porywy będą zbyt silne.',
      done: 'Wszystkie łodzie są w porcie, a latarnię znów słychać. Teraz może wiać.'
    },
    power: {
      title: 'Prąd dla szpitala',
      brief: 'Szpital potrzebuje drugiego agregatu, a ulica jest dla niego za wąska. Zrzuć go z ciężkiego samolotu transportowego nad stadionem. Stamtąd śmigłowiec-dźwig zaniesie go na dach.',
      done: 'Światło raz mignęło i zostało. To był najcięższy ładunek do tej pory.'
    },
    fireworks: {
      title: 'Fajerwerki nad zamkiem',
      brief: 'Wokół zamku stoi sześć baterii fajerwerków, a twój dron wyścigowy niesie zapalnik. Przeleć nisko nad każdą, jedna po drugiej. Nikogo nie ma w pobliżu, a ty masz trzy minuty.',
      done: 'Było je widać w trzech dolinach. Za rok znowu, mówią.'
    },
    finale: {
      title: 'Długi dzień',
      brief: 'Miasteczko świętuje, a ty przydasz się wszędzie: paczka na stadion, sucha trawa płonąca na skraju miasta, zdjęcia z parady. Wieczorem trzeba jeszcze coś przynieść na rynek.',
      done: 'W paczce był klucz do miasta. Jest dla ciebie: dziękujemy za każdy lot.'
    }
  }
};
