import type { StoryTexts } from './en';

export const fr: StoryTexts = {
  say: {
    missions: 'Missions',
    number: 'Mission {n}',
    done: 'accomplie',
    open: 'ouverte',
    locked: 'verrouillée',
    progress: '{n} missions accomplies sur {count}',
    unlock: 'Chaque mission s’ouvre quand la précédente est accomplie. D’autres missions suivront.',
    planes: 'Appareil pour cette mission',
    limit: 'Temps limite\u00a0: {time}',
    limitEased: 'Temps limite\u00a0: {time}, plus qu’au début',
    step: 'Tâche {n}/{count}',
    far: '{far}\u00a0m',
    left: 'encore {time}',
    reach: 'Entre dans la colonne de lumière.',
    land: 'Pose-toi dans l’anneau et reste immobile.',
    takeWinch: 'Reste en vol stationnaire au-dessus de la charge, «\u00a0{rope}\u00a0», puis «\u00a0{take}\u00a0».',
    takeClamp: 'Descends lentement juste au-dessus de la charge, puis «\u00a0{take}\u00a0».',
    drop: '«\u00a0{release}\u00a0» peu avant l’anneau\u00a0: le parachute la fait descendre.',
    lowerWinch: 'Reste au-dessus de l’anneau, «\u00a0{rope}\u00a0», et «\u00a0{release}\u00a0» dès que la charge est posée.',
    lowerClamp: 'Pose-toi dans l’anneau, puis «\u00a0{release}\u00a0».',
    falls: 'La charge est en train de descendre.',
    astray: 'C’était à côté de l’anneau. Tu reçois tout de suite une nouvelle charge.',
    film: 'Garde le nez sur la cible\u00a0: {percent}\u00a0%',
    fill: 'Reste juste au-dessus de l’eau jusqu’à ce que le réservoir soit plein.',
    pour: 'Au-dessus du feu\u00a0: «\u00a0{pour}\u00a0».',
    parts: '{n} sur {count} faits',
    stepDone: 'Tâche accomplie.',
    won: 'Mission accomplie',
    late: 'Le temps est écoulé',
    lateAbout: 'Rien n’est perdu. Réessaie aussi souvent que tu veux.',
    lateEased: 'Rien n’est perdu. La prochaine fois, tu auras plus de temps.',
    next: 'Mission suivante\u00a0: {name}',
    all: 'C’étaient toutes les missions pour l’instant. D’autres suivront.',
    unsaved: 'Ta progression n’a pas pu être enregistrée sur cet appareil.'
  },
  missions: {
    parcel: {
      title: 'Le premier colis',
      brief: 'Ta première commande de pilote de modèles réduits\u00a0: un colis pour le village de l’autre côté de la rivière. Il est déjà dans la soute. Fais un tour au-dessus des ponts pour apprivoiser l’avion, puis largue-le au-dessus de l’anneau. Il a son propre parachute.',
      done: 'Le colis est arrivé, et la nouvelle circule\u00a0: ici, quelqu’un livre.'
    },
    pizza: {
      title: 'Pizza pour deux terrasses',
      brief: 'Deux terrasses au-dessus de la rivière ont passé commande. Pose le drone à caméra à côté du parasol et lâche la boîte, puis file à la seconde.',
      done: 'Encore chaude, écrivent-ils. On parle déjà du dessert.'
    },
    fetch: {
      title: 'Oublié à l’usine',
      brief: 'Un colis est resté entre les halls de l’usine. Cette fois, va le chercher toi-même et apporte-le à l’anneau à l’autre bout de la cour.',
      done: 'Retrouvé et livré. Aller chercher, ça marche aussi.'
    },
    photo: {
      title: 'Un portrait du phare',
      brief: 'Le bureau du port a besoin de photos du phare prises de deux côtés. Entre dans la colonne de lumière, tourne le nez vers la tour et garde-le là jusqu’à ce que la photo soit prise.',
      done: 'Net des deux côtés. L’une des photos sera accrochée au bureau.'
    },
    medicine: {
      title: 'Des médicaments, et vite',
      brief: 'Derrière la falaise, quelqu’un attend des médicaments, et la route est fermée. Passe d’abord par la colonne de lumière qui marque le chemin, puis largue-les au-dessus de l’anneau. Cette fois, le temps est compté.',
      done: 'Ils sont arrivés à temps. Merci, disent-ils, et ils le pensent.'
    },
    bulb: {
      title: 'Une ampoule pour le phare',
      brief: 'La lampe est éteinte et le soir tombe. Descends l’ampoule sur la plate-forme de la galerie, puis va dans la colonne de lumière et prends une photo de la tour pour la personne qui garde le phare.',
      done: 'Le phare est de nouveau prêt pour la nuit.'
    },
    cargo: {
      title: 'Deux caisses du bateau',
      brief: 'La grue du bateau est en réparation. Va chercher les deux caisses sur le pont avec le treuil et pose-les dans l’anneau sur le quai.',
      done: 'Les deux caisses sont à terre et le bateau peut partir à l’heure.'
    },
    drill: {
      title: 'Exercice d’incendie',
      brief: 'Les pompiers s’entraînent avec deux braseros. Remplis le réservoir à la rivière, éteins le premier, remplis de nouveau et éteins le second.',
      done: 'Les deux sont éteints. Les pompiers notent ton numéro.'
    },
    mail: {
      title: 'Courrier pour le navire-musée',
      brief: 'Du courrier pour le vieux porte-avions, et le vent souffle en rafales. Pose-toi sur le pont, prends la réponse à bord et rapporte-la à la plate-forme en mer.',
      done: 'Se poser sur un navire dans les rafales\u00a0: tout le monde n’en est pas capable.'
    },
    show: {
      title: 'La veille de la fête foraine',
      brief: 'La fête foraine ouvre demain et veut des photos au crépuscule\u00a0: d’abord la grande roue, puis le train des montagnes russes en pleine course.',
      done: 'Les photos sont déjà sur les affiches.'
    },
    buoy: {
      title: 'La bouée fugueuse',
      brief: 'Une bouée s’est détachée et dérive près du navire-musée. Repêche-la avec le treuil et pose-la dans l’anneau sur le pont.',
      done: 'La bouée est de retour. Il ne lui manque qu’une chaîne neuve.'
    },
    baskets: {
      title: 'Trois colis autour du château',
      brief: 'Des provisions pour trois campements autour du château en ruine. Largue un colis au-dessus de chaque anneau, l’un après l’autre. Attention aux tours.',
      done: 'Les trois campements sont ravitaillés. On te connaît maintenant aussi dans la vallée voisine.'
    }
  }
};
