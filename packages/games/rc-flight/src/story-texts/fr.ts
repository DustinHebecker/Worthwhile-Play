import type { StoryTexts } from './en';

export const fr: StoryTexts = {
  say: {
    missions: 'Missions',
    number: 'Mission {n}',
    done: 'accomplie',
    open: 'ouverte',
    locked: 'verrouillée',
    progress: '{n} missions accomplies sur {count}',
    unlock: 'Chaque mission s’ouvre quand la précédente est accomplie.',
    planes: 'Appareil pour cette mission',
    limit: 'Temps limite\u00a0: {time}',
    limitEased: 'Temps limite\u00a0: {time}, plus qu’au début',
    step: 'Tâche {n}/{count}',
    far: '{far}\u00a0m',
    left: 'encore {time}',
    reach: 'Entre dans la colonne de lumière.',
    low: 'Traverse la colonne de lumière à moins de {away}\u00a0m de haut.',
    land: 'Pose-toi dans l’anneau et reste immobile.',
    takeWinch: 'Reste en vol stationnaire au-dessus de la charge, «\u00a0{rope}\u00a0», puis «\u00a0{take}\u00a0».',
    takeClamp: 'Descends lentement juste au-dessus de la charge, puis «\u00a0{take}\u00a0».',
    drop: '«\u00a0{release}\u00a0» peu avant l’anneau\u00a0: le parachute la fait descendre.',
    lowerWinch: 'Reste au-dessus de l’anneau, «\u00a0{rope}\u00a0», et «\u00a0{release}\u00a0» dès que la charge est posée.',
    lowerClamp: 'Pose-toi dans l’anneau, puis «\u00a0{release}\u00a0».',
    takeFrame: 'Descends juste au-dessus du module, puis «\u00a0{take}\u00a0».',
    lowerFrame: 'Descends très bas dans l’anneau, puis «\u00a0{release}\u00a0» le module.',
    fly: 'Par les portes, l’une après l’autre.',
    crash: 'Écrase-toi dans l’anneau, exprès.',
    away: 'Éloigne-toi d’au moins {away}\u00a0m.',
    blast: 'Assez loin\u00a0: «\u00a0{blast}\u00a0».',
    blasted: 'Maintenant, regarde.',
    crew: 'Maintenant, tu pilotes\u00a0: {name}.',
    falls: 'La charge est en train de descendre.',
    astray: 'C’était à côté de l’anneau. Tu reçois tout de suite une nouvelle charge.',
    film: 'Garde le nez sur la cible\u00a0: {percent}\u00a0%',
    fill: 'Reste juste au-dessus de l’eau jusqu’à ce que le réservoir soit plein.',
    follow: 'Reste à moins de {away}\u00a0m, nez vers la cible\u00a0: {percent}\u00a0%',
    skim: 'Vole bas au-dessus de l’eau jusqu’à ce que le réservoir soit plein.',
    pour: 'Au-dessus du feu\u00a0: «\u00a0{pour}\u00a0».',
    parts: '{n} sur {count} faits',
    stepDone: 'Tâche accomplie.',
    won: 'Mission accomplie',
    late: 'Le temps est écoulé',
    lateAbout: 'Rien n’est perdu. Réessaie aussi souvent que tu veux.',
    lateEased: 'Rien n’est perdu. La prochaine fois, tu auras plus de temps.',
    next: 'Mission suivante\u00a0: {name}',
    all: 'C’étaient toutes les missions. Tu peux refaire chacune d’elles.',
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
    },
    snow: {
      title: 'Bloqués par la neige',
      brief: 'La cabane sur la crête est bloquée par la neige et a besoin de médicaments. Passe par la colonne de lumière sur la pente, puis descends la caisse dans l’anneau près de la cabane. Il neige et le vent souffle en rafales.',
      done: 'Le poêle est chaud, les médicaments sont là, et on agite une écharpe rouge.'
    },
    modules: {
      title: 'Une machine, trois métiers',
      brief: 'Ton hélicoptère grue porte une boîte, mais ce travail demande un treuil. Pose la boîte dans l’anneau, prends le module du treuil dans le châssis et hisse avec lui la caisse sur le bateau.',
      done: 'Trois métiers dans une machine. Le port s’en souviendra.'
    },
    walkway: {
      title: 'Une passerelle de trois poutres',
      brief: 'Une courte passerelle doit voir le jour au-dessus de la rivière. Pose trois poutres sur leurs traverses, chacune dans son anneau, l’une après l’autre.',
      done: 'Elle tient. Les premiers promeneurs la traversent déjà.'
    },
    cavern: {
      title: 'De la lumière pour la grotte',
      brief: 'Deux camps de spéléologues ont besoin de lampes. Portes-en une dans la première salle et une dans la salle des cristaux. Les lampes sont fragiles et la grotte est étroite.',
      done: 'Ils voient enfin ce qu’ils notaient depuis le début.'
    },
    crash: {
      title: 'Essai de choc',
      brief: 'Un fabricant de blocs de mousse veut savoir ce qu’ils supportent. Fais un tour par la colonne de lumière, puis fonce droit dans le mur. Pour une fois, c’est la commande. Il n’y a personne à proximité.',
      done: 'Les blocs ont tenu. L’avion aussi, plus ou moins.'
    },
    roof: {
      title: 'Un jardin sur le toit',
      brief: 'Le toit aux anneaux doit verdir. Deux bacs à plantes attendent sur le trottoir. Monte les deux et pose-les en douceur.',
      done: 'Le premier jardin de la rue avec vue sur tous les autres.'
    },
    smoke: {
      title: 'Fumée sur la pente',
      brief: 'Au-dessus de la falaise, de l’herbe sèche brûle à deux endroits. Vole bas au-dessus de la mer avec l’avion de lutte contre le feu jusqu’à ce que le réservoir soit plein, et largue l’eau sur la fumée. Tu as six minutes.',
      done: 'Les deux sont éteints avant que le vent tourne. Bien volé.'
    },
    relay: {
      title: 'Deux appareils, un colis',
      brief: 'Un colis venu de loin. Apporte-le avec l’hydravion géant et pose-toi dans la baie devant la plate-forme. Là, l’hélicoptère de mer prend le relais et le porte au navire-musée.',
      done: 'De l’aile au rotor, et personne n’a eu les pieds mouillés.'
    },
    seeds: {
      title: 'Graines rares',
      brief: 'Deux colis de graines rares attendent entre les palmiers. Entre par une porte de la serre, va les chercher l’un après l’autre et apporte-les à l’anneau devant la porte sud.',
      done: 'On les sème demain. L’une des plantes portera ton nom de pilote.'
    },
    express: {
      title: 'Express de nuit',
      brief: 'On cherche un coursier pour la nuit\u00a0: avec le drone de course dans les rues éclairées, par toutes les portes, en deux minutes au plus.',
      done: 'Livré avant que le feu passe au vert.'
    },
    fog: {
      title: 'Dans le brouillard',
      brief: 'Le brouillard couvre le port, et une pièce de rechange doit arriver au quai. Vole de lumière en lumière et pose la caisse dans l’anneau.',
      done: 'Personne ne t’a vu venir, mais tout le monde est content que tu sois là.'
    },
    charge: {
      title: 'Maître artificier',
      brief: 'Un bloc de roche gêne encore dans la carrière\u00a0; il porte un X rouge. Personne n’y travaille aujourd’hui. Pose la charge à côté, éloigne-toi d’au moins 45 mètres et appuie sur le bouton.',
      done: 'Ce n’est plus que du gravier. De loin et en sécurité, c’était même joli.'
    },
    relic: {
      title: 'Une vieille trouvaille',
      brief: 'Sur le chantier, quelque chose d’un autre temps est apparu. Les spécialistes ont évacué le terrain et disent\u00a0: on peut le déplacer, mais en douceur. Porte-le au câble dans le cercle de blocs, éloigne-toi et fais-le sauter là.',
      done: 'Un coup sourd, un nuage, et le chantier peut reprendre. Merci pour ta main sûre.'
    },
    supplies: {
      title: 'Une soute pleine de caisses',
      brief: 'La carrière a besoin de provisions pour toute la semaine. L’avion de transport a quatre caisses dans sa soute. Entre par l’entaille dans la colline et largue les quatre dans l’anneau, en un passage ou en plusieurs.',
      done: 'Quatre parachutes à la fois\u00a0: toute la carrière aurait applaudi.'
    },
    mast: {
      title: 'Trois étages plus haut',
      brief: 'On équipe un mât radio\u00a0: une caisse pour le premier étage, une pour le deuxième, une lampe pour le sommet. Ton hélicoptère grue a le treuil dans son châssis. Le vent souffle en rafales, alors prends ton temps.',
      done: 'La lampe est allumée. La nuit, on la verra jusqu’au village.'
    },
    pharmacy: {
      title: 'Pharmacie de garde',
      brief: 'Il fait nuit dans la petite ville, et trois personnes ont besoin de leurs médicaments. Chacune a un balcon. Pose un petit paquet sur chacun des trois, aussi doucement que possible.',
      done: 'Trois lumières s’éteignent de nouveau. Dormez bien et bon rétablissement.'
    },
    rooffire: {
      title: 'Le feu sur le toit',
      brief: 'Le toit du vieil entrepôt brûle à deux endroits. Il n’y a personne à l’intérieur. Remplis le réservoir à l’étang du parc et éteins les deux avant qu’ils ne se rejoignent. Tu as cinq minutes.',
      done: 'Les deux sont éteints, et le toit a tenu. Les pompiers saluent avec leur échelle.'
    },
    parade: {
      title: 'Images en direct',
      brief: 'Le défilé répète, et la chaîne locale veut le montrer. D’abord une image de l’horloge de la mairie, puis reste avec le soleil du premier char et avec le dragon du dernier.',
      done: 'Le dragon a fait signe. C’est du moins ce qu’on a cru voir à l’écran.'
    },
    storm: {
      title: 'Avis de tempête',
      brief: 'Une tempête approche, et la radio du phare est en panne. Regarde d’abord la baie\u00a0: tous les bateaux sont-ils rentrés\u00a0? Apporte ensuite la nouvelle radio, et atterris sur le pré avant que les rafales ne deviennent trop fortes.',
      done: 'Tous les bateaux sont au port, et on entend de nouveau le phare. Maintenant, ça peut souffler.'
    },
    power: {
      title: 'Du courant pour l’hôpital',
      brief: 'L’hôpital a besoin d’un deuxième groupe électrogène, et la route est trop étroite. Largue-le depuis le gros-porteur au-dessus du stade. De là, l’hélicoptère-grue le porte sur le toit.',
      done: 'La lumière vacille une fois et reste allumée. C’était la charge la plus lourde jusqu’ici.'
    },
    fireworks: {
      title: 'Feu d’artifice sur le château',
      brief: 'Six batteries de feux d’artifice entourent le château, et ton drone de course porte l’allumeur. Passe bas au-dessus de chacune, l’une après l’autre. Il n’y a personne à proximité, et tu as trois minutes.',
      done: 'On l’a vu dans trois vallées. On recommence l’an prochain, disent-ils.'
    },
    finale: {
      title: 'La longue journée',
      brief: 'La ville est en fête, et on a besoin de toi partout\u00a0: un colis pour le stade, de l’herbe sèche qui brûle en bordure de la ville, des images du défilé. Le soir, il reste une chose à apporter sur la place.',
      done: 'Dans le colis, il y avait la clé de la ville. Elle est pour toi\u00a0: merci pour chacun de tes vols.'
    }
  }
};
