import type { StoryTexts } from './en';

export const tr: StoryTexts = {
  say: {
    missions: 'Görevler',
    number: 'Görev {n}',
    done: 'tamamlandı',
    open: 'açık',
    locked: 'kilitli',
    progress: '{count} görevden {n} tanesi tamamlandı',
    unlock: 'Her görev, bir önceki tamamlanınca açılır.',
    planes: 'Bu görev için hava aracı',
    limit: 'Süre sınırı: {time}',
    limitEased: 'Süre sınırı: {time}, baştakinden fazla',
    step: 'Adım {n}/{count}',
    far: '{far}\u00a0m',
    left: 'kalan {time}',
    reach: 'Işık sütununun içine uç.',
    low: 'Işık sütunundan {away}\u00a0m’den alçakta geç.',
    land: 'Halkanın içine in ve dur.',
    takeWinch: 'Yükün üzerinde asılı kal, “{rope}”, sonra “{take}”.',
    takeClamp: 'Yükün tam üzerinde yavaşça alçal, sonra “{take}”.',
    drop: 'Halkadan az önce “{release}”: paraşüt yükü indirir.',
    lowerWinch: 'Halkanın üzerinde asılı kal, “{rope}”, yük yere değince “{release}”.',
    lowerClamp: 'Halkanın içine kon, sonra “{release}”.',
    takeFrame: 'Modülün tam üzerinde alçal, sonra “{take}”.',
    lowerFrame: 'Halkanın içinde yere iyice yaklaş, sonra modülü “{release}”.',
    fly: 'Kapılardan sırayla geç.',
    crash: 'Halkanın içine bilerek çakıl.',
    away: 'Ondan en az {away}\u00a0m uzaklaş.',
    blast: 'Yeterince uzak: “{blast}”.',
    blasted: 'Şimdi izle.',
    crew: 'Şimdi uçurduğun: {name}.',
    falls: 'Yük aşağı iniyor.',
    astray: 'Halkanın dışına düştü. Hemen yeni bir yük alıyorsun.',
    film: 'Burnu hedefte tut: %{percent}',
    fill: 'Depo dolana kadar suyun hemen üzerinde asılı kal.',
    follow: 'En fazla {away}\u00a0m uzakta kal, burnun ona dönük olsun: %{percent}',
    skim: 'Depo dolana kadar suyun üzerinde alçaktan uç.',
    pour: 'Ateşin üzerinde: “{pour}”.',
    parts: '{count} taneden {n} tamam',
    stepDone: 'Adım tamam.',
    won: 'Görev tamamlandı',
    late: 'Süre doldu',
    lateAbout: 'Hiçbir şey kaybolmadı. İstediğin kadar dene.',
    lateEased: 'Hiçbir şey kaybolmadı. Bir dahaki sefere daha çok süren olacak.',
    next: 'Sıradaki görev: {name}',
    all: 'Görevlerin hepsi bu kadardı. Her birini yeniden uçabilirsin.',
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
    },
    snow: {
      title: 'Karda mahsur',
      brief: 'Sırttaki kulübe karda mahsur kaldı ve ilaca ihtiyaç var. Yamaçtaki ışık sütunundan geç, sonra kutuyu kulübenin yanındaki halkaya indir. Kar yağıyor ve rüzgâr sert esiyor.',
      done: 'Soba sıcak, ilaç yerinde, kırmızı bir atkı sallıyorlar.'
    },
    modules: {
      title: 'Tek makine, üç meslek',
      brief: 'Vinç helikopterin bir kutu modülü taşıyor ama bu işe halat vinci gerek. Kutuyu halkaya bırak, vinç modülünü çerçeveye al ve sandığı onunla gemiye kaldır.',
      done: 'Tek makinede üç meslek. Liman bunu unutmaz.'
    },
    walkway: {
      title: 'Üç kirişlik yol',
      brief: 'Nehrin üstüne kısa bir yürüyüş yolu yapılacak. Üç kirişi sırayla desteklerinin üzerine, her birini kendi halkasına koy.',
      done: 'Tam oturdu. İlk yürüyenler üzerinden geçiyor bile.'
    },
    cavern: {
      title: 'Mağaraya ışık',
      brief: 'Mağara araştırmacılarının iki kampına lamba gerek. Birini ilk salona, birini kristal salonuna taşı. Lambalar kırılgan, mağara da dar.',
      done: 'Artık bunca zamandır not ettiklerini görebiliyorlar.'
    },
    crash: {
      title: 'Çarpma testi',
      brief: 'Bir sünger blok üreticisi blokların neye dayandığını bilmek istiyor. Işık sütunundan geçip bir tur at, sonra dosdoğru duvara uç. Bu seferlik iş bu. Yakında kimse yok.',
      done: 'Bloklar dayandı. Uçak da, aşağı yukarı.'
    },
    roof: {
      title: 'Çatıda bahçe',
      brief: 'Halkalı çatı yeşillenecek. Kaldırımda iki saksı duruyor. İkisini de yukarı çıkar ve yavaşça bırak.',
      done: 'Sokağın bütün öbür bahçelere tepeden bakan ilk bahçesi.'
    },
    smoke: {
      title: 'Yamaçta duman',
      brief: 'Kayalığın üstünde iki yerde kuru ot yanıyor. Yangın söndürme uçağıyla depo dolana kadar denizin üzerinde alçaktan uç, sonra suyu dumanın üzerine bırak. Altı dakikan var.',
      done: 'Rüzgâr dönmeden ikisi de söndü. Güzel uçuş.'
    },
    relay: {
      title: 'İki hava aracı, tek paket',
      brief: 'Uzaklardan bir paket. Onu dev uçan botla getir ve platformun önündeki koya in. Orada deniz helikopteri devralıp müze gemisine taşır.',
      done: 'Kanattan rotora, kimsenin ayağı ıslanmadı.'
    },
    seeds: {
      title: 'Nadir tohumlar',
      brief: 'Palmiyelerin arasında iki paket nadir tohum duruyor. Palmiye evine bir kapıdan gir, onları tek tek al ve güney kapısının önündeki halkaya götür.',
      done: 'Yarın ekilecekler. Bitkilerden biri senin çağrı adını alacak.'
    },
    express: {
      title: 'Gece ekspresi',
      brief: 'Gece için kurye aranıyor: yarış dronuyla ışıklı sokaklardan, bütün kapılardan, en çok iki dakikada.',
      done: 'Işık yeşile dönmeden teslim edildi.'
    },
    fog: {
      title: 'Siste',
      brief: 'Limanın üzerinde sis var ve bir yedek parça rıhtıma ulaşmalı. Işıktan ışığa uç ve sandığı halkaya bırak.',
      done: 'Geldiğini kimse görmedi ama herkes geldiğine memnun.'
    },
    charge: {
      title: 'Patlatma ustası',
      brief: 'Taş ocağında hâlâ yolu kapatan bir kaya var; üzerinde kırmızı bir X işareti duruyor. Bugün orada kimse çalışmıyor. Patlayıcıyı yanına bırak, en az 45 metre uzaklaş ve düğmeye bas.',
      done: 'Artık çakıl oldu. Güvenli uzaklıktan güzel bile görünüyordu.'
    },
    relic: {
      title: 'Eski bir buluntu',
      brief: 'Şantiyede çok eskiden kalma bir şey ortaya çıktı. Uzmanlar alanı boşalttı ve diyor ki: taşınabilir ama yavaşça. Onu halatla blokların çevrelediği halkaya taşı, uzaklaş ve orada patlat.',
      done: 'Boğuk bir ses, bir bulut ve şantiye işine devam edebilir. Sakin ellerin için teşekkürler.'
    },
    supplies: {
      title: 'Sandık dolu ambar',
      brief: 'Taş ocağına bütün hafta için erzak gerek. Nakliye uçağının ambarında dört sandık var. Tepedeki yarıktan içeri uç ve dördünü de halkanın içine bırak, tek geçişte ya da birkaç geçişte.',
      done: 'Aynı anda dört paraşüt: bütün ocak alkışlardı.'
    },
    mast: {
      title: 'Üç kat yukarı',
      brief: 'Bir telsiz direği donatılıyor: ilk kata bir sandık, ikinciye bir sandık, tepeye bir lamba. Vinç helikopterinin çerçevesinde halat vinci takılı. Rüzgâr sert esiyor, acele etme.',
      done: 'Lamba yanıyor. Gece köyden bile görülecek.'
    },
    pharmacy: {
      title: 'Nöbetçi eczane',
      brief: 'Kasabada gece oldu ve üç kişinin ilacına ihtiyacı var. Her birinin bir balkonu var. Üç balkonun her birine, olabildiğince sessizce birer paket bırak.',
      done: 'Üç ışık yeniden söndü. İyi uykular ve geçmiş olsun.'
    },
    rooffire: {
      title: 'Çatıda yangın',
      brief: 'Eski deponun çatısı iki yerden yanıyor. İçeride kimse yok. Depoyu parktaki gölette doldur ve ikisini birleşmeden söndür. Beş dakikan var.',
      done: 'İkisi de söndü, çatı da dayandı. İtfaiye merdiveniyle selam veriyor.'
    },
    parade: {
      title: 'Canlı görüntüler',
      brief: 'Geçit alayı prova yapıyor ve yerel kanal onu göstermek istiyor. Önce belediye binasının saatini görüntüle, sonra ilk arabadaki güneşin ve son arabadaki ejderhanın yanında kal.',
      done: 'Ejderha el salladı. En azından ekranda öyle görünüyordu.'
    },
    storm: {
      title: 'Fırtına uyarısı',
      brief: 'Fırtına yaklaşıyor ve deniz fenerindeki telsiz bozuldu. Önce koya bak: Bütün tekneler döndü mü? Sonra yeni telsizi götür ve rüzgâr darbeleri fazla güçlenmeden çayıra in.',
      done: 'Bütün tekneler limanda, fenerin sesi de yeniden geliyor. Artık esebilir.'
    },
    power: {
      title: 'Hastaneye elektrik',
      brief: 'Hastanenin ikinci bir jeneratöre ihtiyacı var, ama yol onun için çok dar. Onu ağır nakliye uçağından stadyumun üzerine bırak. Oradan vinç helikopteri çatıya taşıyacak.',
      done: 'Işık bir kez titredi ve yanık kaldı. Bu, şimdiye kadarki en ağır yüktü.'
    },
    fireworks: {
      title: 'Kalenin üstünde havai fişek',
      brief: 'Kalenin çevresinde altı havai fişek bataryası duruyor ve ateşleyiciyi yarış dronun taşıyor. Her birinin üzerinden sırayla alçaktan geç. Yakında kimse yok ve üç dakikan var.',
      done: 'Üç vadiden görüldü. Seneye yine, diyorlar.'
    },
    finale: {
      title: 'Uzun gün',
      brief: 'Kasaba kutlama yapıyor ve sana her yerde ihtiyaç var: stadyuma bir paket, kasabanın kenarında yanan kuru otlar, geçit alayından görüntüler. Akşam meydana götürülecek bir şey daha var.',
      done: 'Pakette kasabanın anahtarı vardı. O senin: Her bir uçuş için teşekkürler.'
    }
  }
};
