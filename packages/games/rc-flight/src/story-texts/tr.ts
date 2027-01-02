import type { StoryTexts } from './en';

export const tr: StoryTexts = {
  say: {
    missions: 'Görevler',
    number: 'Görev {n}',
    done: 'tamamlandı',
    open: 'açık',
    locked: 'kilitli',
    progress: '{count} görevden {n} tanesi tamamlandı',
    unlock: 'Her görev, bir önceki tamamlanınca açılır. Yeni görevler gelecek.',
    planes: 'Bu görev için hava aracı',
    limit: 'Süre sınırı: {time}',
    limitEased: 'Süre sınırı: {time}, baştakinden fazla',
    step: 'Adım {n}/{count}',
    far: '{far}\u00a0m',
    left: 'kalan {time}',
    reach: 'Işık sütununun içine uç.',
    land: 'Halkanın içine in ve dur.',
    takeWinch: 'Yükün üzerinde asılı kal, “{rope}”, sonra “{take}”.',
    takeClamp: 'Yükün tam üzerinde yavaşça alçal, sonra “{take}”.',
    drop: 'Halkadan az önce “{release}”: paraşüt yükü indirir.',
    lowerWinch: 'Halkanın üzerinde asılı kal, “{rope}”, yük yere değince “{release}”.',
    lowerClamp: 'Halkanın içine kon, sonra “{release}”.',
    falls: 'Yük aşağı iniyor.',
    astray: 'Halkanın dışına düştü. Hemen yeni bir yük alıyorsun.',
    film: 'Burnu hedefte tut: %{percent}',
    fill: 'Depo dolana kadar suyun hemen üzerinde asılı kal.',
    pour: 'Ateşin üzerinde: “{pour}”.',
    parts: '{count} taneden {n} tamam',
    stepDone: 'Adım tamam.',
    won: 'Görev tamamlandı',
    late: 'Süre doldu',
    lateAbout: 'Hiçbir şey kaybolmadı. İstediğin kadar dene.',
    lateEased: 'Hiçbir şey kaybolmadı. Bir dahaki sefere daha çok süren olacak.',
    next: 'Sıradaki görev: {name}',
    all: 'Şimdilik görevlerin hepsi bu kadar. Yenileri gelecek.',
    unsaved: 'İlerlemen bu cihaza kaydedilemedi.'
  },
  missions: {
    parcel: {
      title: 'İlk paket',
      brief: 'Model pilotu olarak ilk siparişin: nehrin karşısındaki köye bir paket. Zaten ambarda. Uçağı tanımak için köprülerin üzerinde bir tur at, sonra paketi halkanın üzerinde bırak. Kendi paraşütü var.',
      done: 'Paket yerine ulaştı ve haber yayılıyor: burada teslimat yapan biri var.'
    },
    pizza: {
      title: 'İki terasa pizza',
      brief: 'Nehrin üstündeki iki teras sipariş verdi. Kameralı dronu güneş şemsiyesinin yanına indir ve kutuyu bırak, sonra ikincisine geç.',
      done: 'Hâlâ sıcak, diye yazıyorlar. Tatlının lafı bile açıldı.'
    },
    fetch: {
      title: 'Fabrikada unutulan',
      brief: 'Fabrika binalarının arasında bir paket kalmış. Bu kez onu kendin al ve avlunun öbür ucundaki halkaya götür.',
      done: 'Bulundu ve teslim edildi. Almak da oluyormuş.'
    },
    photo: {
      title: 'Deniz fenerinin portresi',
      brief: 'Liman bürosunun, fenerin iki yönden fotoğraflarına ihtiyacı var. Işık sütununa gir, burnu kuleye çevir ve fotoğraf çekilene kadar orada tut.',
      done: 'İki yönden de net. Biri büronun duvarına asılacak.'
    },
    medicine: {
      title: 'İlaç, hem de çabuk',
      brief: 'Kayalığın ardında biri ilaç bekliyor ve yol kapalı. Önce yolu gösteren ışık sütunundan geç, sonra halkanın üzerinde bırak. Bu kez süre işliyor.',
      done: 'Zamanında yetişti. Teşekkür ediyorlar, hem de içten.'
    },
    bulb: {
      title: 'Fenere yeni ampul',
      brief: 'Lamba sönük ve akşam oluyor. Ampulü balkonun yanındaki platforma indir, sonra ışık sütununa uç ve fener bekçisi için kulenin fotoğrafını çek.',
      done: 'Fener yine geceye hazır.'
    },
    cargo: {
      title: 'Gemiden iki sandık',
      brief: 'Geminin vinci tamirde. Halatla güverteden iki sandığı da al ve rıhtımdaki halkaya bırak.',
      done: 'İki sandık da karada, gemi zamanında kalkabilir.'
    },
    drill: {
      title: 'Yangın tatbikatı',
      brief: 'İtfaiye iki ateş çanağıyla tatbikat yapıyor. Depoyu nehirden doldur, ilkini söndür, yeniden doldur ve ikincisini söndür.',
      done: 'İkisi de söndü. İtfaiye numaranı not ediyor.'
    },
    mail: {
      title: 'Müze gemisine posta',
      brief: 'Eski uçak gemisine posta var ve rüzgâr sert esiyor. Güvertesine in, cevabı al ve denizdeki platforma geri götür.',
      done: 'Sert rüzgârda bir gemiye inmek: bunu herkes yapamaz.'
    },
    show: {
      title: 'Lunapark açılmadan bir gece önce',
      brief: 'Lunapark yarın açılıyor ve alacakaranlıkta fotoğraf istiyor: önce dönme dolap, sonra hız treni giderken.',
      done: 'Fotoğraflar afişlerde bile.'
    },
    buoy: {
      title: 'Kaçak şamandıra',
      brief: 'Bir şamandıra kopmuş, müze gemisinin yanında sürükleniyor. Halatla sudan çıkar ve güvertedeki halkaya bırak.',
      done: 'Şamandıra geri geldi. Yalnızca yeni bir zincire ihtiyacı var.'
    },
    baskets: {
      title: 'Kalenin çevresine üç paket',
      brief: 'Kale kalıntısının çevresindeki üç kampa erzak. Her halkanın üzerinde birer paket bırak, sırayla. Kulelere dikkat et.',
      done: 'Üç kampın da erzakı tamam. Artık yan vadide de seni tanıyorlar.'
    }
  }
};
