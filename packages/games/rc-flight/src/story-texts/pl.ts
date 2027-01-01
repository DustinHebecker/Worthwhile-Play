import type { StoryTexts } from './en';

export const pl: StoryTexts = {
  say: {
    missions: 'Misje',
    number: 'Misja {n}',
    done: 'wykonana',
    open: 'otwarta',
    locked: 'zablokowana',
    progress: 'Wykonane misje: {n} z {count}',
    unlock: 'Każda misja otwiera się po wykonaniu poprzedniej. Będą kolejne misje.',
    planes: 'Maszyna do tej misji',
    limit: 'Limit czasu: {time}',
    limitEased: 'Limit czasu: {time}, więcej niż na początku',
    step: 'Zadanie {n}/{count}',
    far: '{far}\u00a0m',
    left: 'zostało {time}',
    reach: 'Wleć w słup światła.',
    land: 'Wyląduj w pierścieniu i zatrzymaj się.',
    takeWinch: 'Zawiśnij nad ładunkiem, „{rope}”, potem „{take}”.',
    takeClamp: 'Zejdź powoli tuż nad ładunek, potem „{take}”.',
    drop: '„{release}” tuż przed pierścieniem: spadochron sprowadzi ładunek na dół.',
    lowerWinch: 'Zawiśnij nad pierścieniem, „{rope}”, i „{release}”, gdy ładunek stanie.',
    lowerClamp: 'Usiądź w pierścieniu, potem „{release}”.',
    falls: 'Ładunek opada.',
    astray: 'To było obok pierścienia. Zaraz dostaniesz nowy ładunek.',
    film: 'Trzymaj nos na celu: {percent}\u00a0%',
    fill: 'Wiś tuż nad wodą, aż zbiornik będzie pełny.',
    pour: 'Nad ogniem: „{pour}”.',
    parts: 'Gotowe: {n} z {count}',
    stepDone: 'Zadanie wykonane.',
    won: 'Misja wykonana',
    late: 'Czas minął',
    lateAbout: 'Nic nie przepadło. Próbuj tak często, jak chcesz.',
    lateEased: 'Nic nie przepadło. Następnym razem będzie więcej czasu.',
    next: 'Następna misja: {name}',
    all: 'To na razie wszystkie misje. Będą kolejne.',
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
    }
  }
};
