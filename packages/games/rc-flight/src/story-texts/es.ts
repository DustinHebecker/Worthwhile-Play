import type { StoryTexts } from './en';

export const es: StoryTexts = {
  say: {
    missions: 'Misiones',
    number: 'Misión {n}',
    done: 'hecha',
    open: 'abierta',
    locked: 'bloqueada',
    progress: '{n} de {count} misiones hechas',
    unlock: 'Cada misión se abre al terminar la anterior. Habrá más misiones.',
    planes: 'Aparato para esta misión',
    limit: 'Tiempo límite: {time}',
    limitEased: 'Tiempo límite: {time}, más que al principio',
    step: 'Tarea {n}/{count}',
    far: '{far}\u00a0m',
    left: 'quedan {time}',
    reach: 'Entra volando en la columna de luz.',
    land: 'Aterriza dentro del anillo y quédate quieto.',
    takeWinch: 'Quédate en el aire sobre la carga, «{rope}» y luego «{take}».',
    takeClamp: 'Baja despacio justo encima de la carga y luego «{take}».',
    drop: '«{release}» poco antes del anillo: el paracaídas la baja.',
    lowerWinch: 'Quédate en el aire sobre el anillo, «{rope}», y «{release}» cuando la carga esté en el suelo.',
    lowerClamp: 'Pósate dentro del anillo y luego «{release}».',
    falls: 'La carga está bajando.',
    astray: 'Ha caído fuera del anillo. Enseguida tendrás otra carga.',
    film: 'Mantén el morro hacia el objetivo: {percent}\u00a0%',
    fill: 'Quédate en el aire muy cerca del agua hasta llenar el depósito.',
    pour: 'Sobre el fuego: «{pour}».',
    parts: '{n} de {count} hechas',
    stepDone: 'Tarea hecha.',
    won: 'Misión cumplida',
    late: 'Se acabó el tiempo',
    lateAbout: 'No se pierde nada. Inténtalo todas las veces que quieras.',
    lateEased: 'No se pierde nada. La próxima vez tendrás más tiempo.',
    next: 'Siguiente misión: {name}',
    all: 'Estas eran todas las misiones por ahora. Habrá más.',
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
    }
  }
};
