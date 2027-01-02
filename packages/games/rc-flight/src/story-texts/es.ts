import type { StoryTexts } from './en';

export const es: StoryTexts = {
  say: {
    missions: 'Misiones',
    number: 'Misión {n}',
    done: 'hecha',
    open: 'abierta',
    locked: 'bloqueada',
    progress: '{n} de {count} misiones hechas',
    unlock: 'Cada misión se abre al terminar la anterior.',
    planes: 'Aparato para esta misión',
    limit: 'Tiempo límite: {time}',
    limitEased: 'Tiempo límite: {time}, más que al principio',
    step: 'Tarea {n}/{count}',
    far: '{far}\u00a0m',
    left: 'quedan {time}',
    reach: 'Entra volando en la columna de luz.',
    low: 'Cruza la columna de luz a menos de {away}\u00a0m de altura.',
    land: 'Aterriza dentro del anillo y quédate quieto.',
    takeWinch: 'Quédate en el aire sobre la carga, «{rope}» y luego «{take}».',
    takeClamp: 'Baja despacio justo encima de la carga y luego «{take}».',
    drop: '«{release}» poco antes del anillo: el paracaídas la baja.',
    lowerWinch: 'Quédate en el aire sobre el anillo, «{rope}», y «{release}» cuando la carga esté en el suelo.',
    lowerClamp: 'Pósate dentro del anillo y luego «{release}».',
    takeFrame: 'Baja justo encima del módulo y luego «{take}».',
    lowerFrame: 'Baja casi hasta el suelo dentro del anillo y luego «{release}» el módulo.',
    fly: 'Por las puertas, una tras otra.',
    crash: 'Estréllate en el anillo, a propósito.',
    away: 'Aléjate al menos {away}\u00a0m.',
    blast: 'Bastante lejos: «{blast}».',
    blasted: 'Ahora mira.',
    crew: 'Ahora vuelas: {name}.',
    falls: 'La carga está bajando.',
    astray: 'Ha caído fuera del anillo. Enseguida tendrás otra carga.',
    film: 'Mantén el morro hacia el objetivo: {percent}\u00a0%',
    fill: 'Quédate en el aire muy cerca del agua hasta llenar el depósito.',
    follow: 'Quédate a menos de {away}\u00a0m, con el morro hacia él: {percent}\u00a0%',
    skim: 'Vuela bajo sobre el agua hasta llenar el depósito.',
    pour: 'Sobre el fuego: «{pour}».',
    parts: '{n} de {count} hechas',
    stepDone: 'Tarea hecha.',
    won: 'Misión cumplida',
    late: 'Se acabó el tiempo',
    lateAbout: 'No se pierde nada. Inténtalo todas las veces que quieras.',
    lateEased: 'No se pierde nada. La próxima vez tendrás más tiempo.',
    next: 'Siguiente misión: {name}',
    all: 'Esas eran todas las misiones. Puedes volver a volar cualquiera.',
    unsaved: 'No se ha podido guardar tu progreso en este dispositivo.'
  },
  missions: {
    parcel: {
      title: 'El primer paquete',
      brief: 'Tu primer encargo como piloto de modelos: un paquete para el pueblo del otro lado del río. Ya está en la bodega. Da una vuelta sobre los puentes para conocer el avión y luego suéltalo sobre el anillo. Lleva su propio paracaídas.',
      done: 'El paquete ha llegado y se corre la voz: aquí hay alguien que reparte.'
    },
    pizza: {
      title: 'Pizza para dos terrazas',
      brief: 'Dos terrazas sobre el río han hecho un pedido. Posa el dron con cámara junto a la sombrilla y suelta la caja; después, a la segunda.',
      done: 'Aún caliente, escriben. Ya se habla del postre.'
    },
    fetch: {
      title: 'Olvidado en la fábrica',
      brief: 'Entre las naves de la fábrica se ha quedado un paquete. Esta vez recógelo tú y llévalo al anillo del otro extremo del patio.',
      done: 'Encontrado y entregado. Recoger también se te da bien.'
    },
    photo: {
      title: 'Un retrato del faro',
      brief: 'La oficina del puerto necesita fotos del faro desde dos lados. Entra en la columna de luz, gira el morro hacia la torre y mantenlo ahí hasta que la foto esté hecha.',
      done: 'Nítido desde los dos lados. Una de las fotos se colgará en la oficina.'
    },
    medicine: {
      title: 'Medicinas, y deprisa',
      brief: 'Detrás del acantilado alguien espera unas medicinas y la carretera está cortada. Primero pasa por la columna de luz que marca el camino y luego suéltalas sobre el anillo. Esta vez corre el reloj.',
      done: 'Llegaron a tiempo. Gracias, dicen, y lo dicen de verdad.'
    },
    bulb: {
      title: 'Una bombilla para el faro',
      brief: 'La lámpara está apagada y cae la tarde. Baja la bombilla hasta la plataforma de la galería, vuela después a la columna de luz y hazle una foto a la torre para la persona que cuida el faro.',
      done: 'El faro vuelve a estar listo para la noche.'
    },
    cargo: {
      title: 'Dos cajas del barco',
      brief: 'La grúa del barco está en reparación. Recoge las dos cajas de la cubierta con el cabrestante y déjalas en el anillo del muelle.',
      done: 'Las dos cajas están en tierra y el barco puede zarpar a tiempo.'
    },
    drill: {
      title: 'Ejercicio contra incendios',
      brief: 'Los bomberos practican con dos braseros. Llena el depósito en el río, apaga el primero, vuelve a llenarlo y apaga el segundo.',
      done: 'Los dos están apagados. Los bomberos se apuntan tu número.'
    },
    mail: {
      title: 'Correo para el barco museo',
      brief: 'Correo para el viejo portaaviones, y el viento sopla a ráfagas. Aterriza en la cubierta, sube la respuesta a bordo y llévala de vuelta a la plataforma en el mar.',
      done: 'Aterrizar en un barco con ráfagas: eso no lo hace cualquiera.'
    },
    show: {
      title: 'La víspera de la feria',
      brief: 'La feria abre mañana y quiere fotos al anochecer: primero la noria y luego el tren de la montaña rusa en marcha.',
      done: 'Las fotos ya están en los carteles.'
    },
    buoy: {
      title: 'La boya fugada',
      brief: 'Una boya se ha soltado y flota junto al barco museo. Sácala del agua con el cabrestante y déjala en el anillo de la cubierta.',
      done: 'La boya ha vuelto. Solo le falta una cadena nueva.'
    },
    baskets: {
      title: 'Tres paquetes alrededor del castillo',
      brief: 'Provisiones para tres campamentos alrededor del castillo en ruinas. Suelta un paquete sobre cada anillo, uno tras otro. Cuidado con las torres.',
      done: 'Los tres campamentos tienen sus provisiones. Ya te conocen también en el valle vecino.'
    },
    snow: {
      title: 'Aislados por la nieve',
      brief: 'La cabaña de la cresta está aislada por la nieve y necesita medicinas. Pasa por la columna de luz de la ladera y baja después la caja en el anillo junto a la cabaña. Nieva y el viento sopla a ráfagas.',
      done: 'La estufa está caliente, las medicinas han llegado y saludan con una bufanda roja.'
    },
    modules: {
      title: 'Una máquina, tres oficios',
      brief: 'Tu helicóptero grúa lleva una caja, pero este encargo necesita un cabrestante. Deja la caja en el anillo, toma el módulo del cabrestante en el bastidor y sube con él el cajón al barco.',
      done: 'Tres oficios en una máquina. En el puerto se acordarán.'
    },
    walkway: {
      title: 'Una pasarela de tres vigas',
      brief: 'Sobre el río se va a construir una pasarela corta. Coloca tres vigas sobre sus traviesas, cada una en su anillo, una tras otra.',
      done: 'Encaja. Los primeros paseantes ya la cruzan.'
    },
    cavern: {
      title: 'Luz para la cueva',
      brief: 'Dos campamentos de espeleólogos necesitan lámparas. Lleva una a la primera sala y otra a la sala de los cristales. Las lámparas son frágiles y la cueva es estrecha.',
      done: 'Ahora ven lo que llevaban todo el tiempo anotando.'
    },
    crash: {
      title: 'Prueba de choque',
      brief: 'Un fabricante de bloques de espuma quiere saber cuánto aguantan. Da una vuelta por la columna de luz y luego vuela directo contra el muro. Por una vez, ese es el encargo. No hay nadie cerca.',
      done: 'Los bloques aguantaron. El avión también, más o menos.'
    },
    roof: {
      title: 'Un jardín en la azotea',
      brief: 'La azotea de los anillos quiere ser verde. Hay dos macetas en la acera. Sube las dos y déjalas con suavidad.',
      done: 'El primer jardín de la calle con vistas a todos los demás.'
    },
    smoke: {
      title: 'Humo en la ladera',
      brief: 'Sobre el acantilado arde hierba seca en dos sitios. Vuela con el avión contra incendios bajo sobre el mar hasta llenar el depósito y suelta el agua sobre el humo. Tienes seis minutos.',
      done: 'Los dos están apagados antes de que cambiara el viento. Bien volado.'
    },
    relay: {
      title: 'Dos aparatos, un paquete',
      brief: 'Un paquete que viene de lejos. Tráelo con el hidroavión gigante y pósate en la bahía ante la plataforma. Allí toma el relevo el helicóptero marino y lo lleva al barco museo.',
      done: 'Del ala al rotor, y nadie se ha mojado los pies.'
    },
    seeds: {
      title: 'Semillas raras',
      brief: 'Dos paquetes de semillas raras están entre las palmeras. Entra por una puerta del invernadero, recógelos uno tras otro y llévalos al anillo de la puerta sur.',
      done: 'Mañana se siembran. Una de las plantas llevará tu nombre de piloto.'
    },
    express: {
      title: 'Expreso nocturno',
      brief: 'Se busca mensajero para la noche: con el dron de carreras por las calles iluminadas, por todas las puertas, en dos minutos como mucho.',
      done: 'Entregado antes de que el semáforo se pusiera en verde.'
    },
    fog: {
      title: 'En la niebla',
      brief: 'Hay niebla sobre el puerto y una pieza de repuesto tiene que llegar al muelle. Vuela de luz en luz y deja la caja en el anillo.',
      done: 'Nadie te vio venir, pero todos se alegran de que estés aquí.'
    },
    charge: {
      title: 'Maestro de voladuras',
      brief: 'En la cantera queda un bloque de roca que estorba; lleva una X roja. Hoy no trabaja nadie allí. Deja la carga a su lado, aléjate al menos 45 metros y pulsa el botón.',
      done: 'Ahora es grava. Desde una distancia segura hasta fue bonito.'
    },
    relic: {
      title: 'Un hallazgo antiguo',
      brief: 'En la obra ha aparecido algo de hace mucho tiempo. Los expertos han despejado la zona y dicen: se puede mover, pero con suavidad. Llévalo con el cable al círculo de bloques, aléjate y hazlo estallar allí.',
      done: 'Un golpe sordo, una nube, y la obra puede seguir. Gracias por tu pulso firme.'
    },
    supplies: {
      title: 'Una bodega llena de cajas',
      brief: 'La cantera necesita provisiones para toda la semana. El avión de transporte lleva cuatro cajas en la bodega. Entra volando por el corte de la colina y suelta las cuatro dentro del anillo, en una pasada o en varias.',
      done: 'Cuatro paracaídas a la vez: toda la cantera habría aplaudido.'
    },
    mast: {
      title: 'Tres pisos arriba',
      brief: 'Se equipa un mástil de radio: una caja para el primer piso, otra para el segundo y una lámpara para lo más alto. Tu helicóptero grúa lleva el cabrestante en el bastidor. El viento sopla a ráfagas, así que tómate tu tiempo.',
      done: 'La lámpara está encendida. De noche se verá desde el pueblo.'
    },
    pharmacy: {
      title: 'Farmacia de guardia',
      brief: 'Es de noche en la ciudad y tres personas necesitan sus medicinas. Cada una tiene un balcón. Deja un paquetito en cada uno de los tres, con el menor ruido posible.',
      done: 'Tres luces se apagan de nuevo. Que duerman bien y se mejoren pronto.'
    },
    rooffire: {
      title: 'Fuego en el tejado',
      brief: 'El tejado del viejo almacén arde en dos sitios. Dentro no hay nadie. Llena el depósito en el estanque del parque y apaga los dos antes de que se junten. Tienes cinco minutos.',
      done: 'Los dos están apagados y el tejado ha aguantado. Los bomberos saludan con la escalera.'
    },
    parade: {
      title: 'Imágenes en directo',
      brief: 'El desfile está ensayando y la emisora local quiere mostrarlo. Primero una imagen del reloj del ayuntamiento; después quédate con el sol de la primera carroza y con el dragón de la última.',
      done: 'El dragón saludó. Al menos eso parecía en la pantalla.'
    },
    storm: {
      title: 'Aviso de tormenta',
      brief: 'Se acerca una tormenta y la radio del faro ha fallado. Mira primero la bahía: ¿están dentro todos los barcos? Lleva después la radio nueva y aterriza en el prado antes de que las rachas sean demasiado fuertes.',
      done: 'Todos los barcos están en el puerto y el faro vuelve a oírse. Ahora, que sople.'
    },
    power: {
      title: 'Corriente para el hospital',
      brief: 'El hospital necesita un segundo generador y la calle es demasiado estrecha. Suéltalo desde el avión de carga pesada sobre el estadio. Desde allí, el helicóptero grúa lo lleva al tejado.',
      done: 'La luz parpadea una vez y se queda encendida. Fue la carga más pesada hasta ahora.'
    },
    fireworks: {
      title: 'Fuegos artificiales en el castillo',
      brief: 'Alrededor del castillo hay seis baterías de fuegos artificiales y tu dron de carreras lleva el encendedor. Pasa bajo sobre cada una, una tras otra. No hay nadie cerca y tienes tres minutos.',
      done: 'Se vio en tres valles. El año que viene, otra vez, dicen.'
    },
    finale: {
      title: 'El largo día',
      brief: 'La ciudad está de fiesta y te necesitan en todas partes: un paquete para el estadio, hierba seca que arde en las afueras, imágenes del desfile. Por la tarde queda algo más que llevar a la plaza.',
      done: 'En el paquete estaba la llave de la ciudad. Es para ti: gracias por cada vuelo.'
    }
  }
};
