import type { GameMessages } from '@wp/game-core';
import { withPartyMessages } from '@wp/party/messages';

/** Texts in all 16 UI languages, one row per language in the order of `KEYS`. "Give the device to …" comes from @wp/party. */
const KEYS = [
  'title', 'tagline', 'rules', 'twice', 'easy', 'start', 'turn',
  'look.how', 'mark', 'swap', 'swapped', 'place', 'place.how', 'place.others', 'slider', 'at', 'toLow', 'toHigh', 'uncover', 'again', 'back',
  'you', 'both', 'close.0', 'close.1', 'close.2', 'close.3', 'talk', 'next', 'last', 'end', 'end.how', 'result.completed'
] as const;
type Row = readonly string[] & { readonly length: (typeof KEYS)['length'] };

const ROWS = {
  en: [
    'Somewhere in Between', 'One of you sees a place between two opposites and names one thing that belongs there. Can the others find the place?',
    'Type in who is playing. One person takes the device and sees two opposites, for example cold and hot, and a mark somewhere between them. That person names one thing that belongs exactly there, and says nothing more. The others talk it over and agree on a place. Then the mark is uncovered, and the device goes on. You play together, not against each other, and there are no points: the best part is talking about why you think so.',
    'Two turns each', 'Only simple opposites, good for children', 'Start', 'Turn {n} of {m}',
    'Only you see the mark. Think of one thing that belongs exactly there.', 'Mark', 'Other opposites', 'Swapped. Look again.', 'Where does it belong?', '{name} names one thing out loud, and says nothing more.', 'The others talk it over and agree on a place.', 'Your place between “{low}” and “{high}”', '{n} of {m}, counted from “{low}”', 'Towards “{low}”', 'Towards “{high}”', 'Uncover the mark', '{name} looks again', 'Back',
    'Your place', 'Your place and the mark', 'Exactly there!', 'Very close!', 'Not far off', 'A good way apart', 'What did you have in mind, {name}?', 'On to {name}', 'Look back', 'Your game', 'That is how close you were:', 'All marks are uncovered.'
  ],
  de: [
    'Irgendwo dazwischen', 'Eine Person sieht eine Stelle zwischen zwei Gegensätzen und nennt etwas, das genau dort hingehört. Finden die anderen die Stelle?',
    'Tragt ein, wer mitspielt. Eine Person nimmt das Gerät und sieht zwei Gegensätze, zum Beispiel kalt und heiß, und irgendwo dazwischen eine Marke. Sie nennt etwas, das genau dort hingehört, und sagt sonst nichts. Die anderen beraten sich und einigen sich auf eine Stelle. Dann wird die Marke aufgedeckt, und das Gerät geht weiter. Ihr spielt zusammen und nicht gegeneinander, und es gibt keine Punkte: Das Schönste ist das Gespräch darüber, warum ihr das so seht.',
    'Jeder ist zweimal dran', 'Nur einfache Gegensätze, gut für Kinder', 'Los geht’s', 'Runde {n} von {m}',
    'Nur du siehst die Marke. Überlege dir etwas, das genau dort hingehört.', 'Marke', 'Andere Gegensätze', 'Getauscht. Schau noch einmal.', 'Wo gehört es hin?', '{name} nennt laut eine Sache und sagt sonst nichts.', 'Die anderen beraten sich und einigen sich auf eine Stelle.', 'Eure Stelle zwischen „{low}“ und „{high}“', '{n} von {m}, gezählt ab „{low}“', 'Richtung „{low}“', 'Richtung „{high}“', 'Marke aufdecken', '{name} schaut noch einmal', 'Zurück',
    'Eure Stelle', 'Eure Stelle und die Marke', 'Genau getroffen!', 'Ganz nah dran!', 'Nicht weit weg', 'Ein gutes Stück auseinander', 'Woran hast du gedacht, {name}?', 'Weiter mit {name}', 'Rückblick', 'Euer Spiel', 'So nah wart ihr dran:', 'Alle Marken sind aufgedeckt.'
  ],
  nl: [
    'Ergens ertussenin', 'Eén van jullie ziet een plek tussen twee tegenpolen en noemt iets dat daar precies past. Vinden de anderen de plek?',
    'Vul in wie er meedoen. Eén persoon pakt het apparaat en ziet twee tegenpolen, bijvoorbeeld koud en heet, en ergens ertussen een merkteken. Die persoon noemt één ding dat daar precies past en zegt verder niets. De anderen overleggen en kiezen samen een plek. Dan wordt het merkteken onthuld en gaat het apparaat verder. Jullie spelen samen, niet tegen elkaar, en er zijn geen punten: het leukste is praten over waarom je dat vindt.',
    'Ieder twee beurten', 'Alleen eenvoudige tegenpolen, goed voor kinderen', 'Beginnen', 'Beurt {n} van {m}',
    'Alleen jij ziet het merkteken. Bedenk iets dat daar precies past.', 'Merkteken', 'Andere tegenpolen', 'Gewisseld. Kijk nog een keer.', 'Waar hoort het?', '{name} noemt hardop één ding en zegt verder niets.', 'De anderen overleggen en kiezen samen een plek.', 'Jullie plek tussen ‘{low}’ en ‘{high}’', '{n} van {m}, geteld vanaf ‘{low}’', 'Richting ‘{low}’', 'Richting ‘{high}’', 'Merkteken onthullen', '{name} kijkt nog eens', 'Terug',
    'Jullie plek', 'Jullie plek en het merkteken', 'Precies raak!', 'Heel dichtbij!', 'Niet ver ernaast', 'Een flink stuk uit elkaar', 'Waar dacht je aan, {name}?', 'Verder met {name}', 'Terugblik', 'Jullie spel', 'Zo dichtbij waren jullie:', 'Alle merktekens zijn onthuld.'
  ],
  es: [
    'En algún punto intermedio', 'Una persona ve un punto entre dos opuestos y nombra algo que encaja justo ahí. ¿Encontrarán los demás el punto?',
    'Escribid quién juega. Una persona toma el dispositivo y ve dos opuestos, por ejemplo frío y caliente, y una marca en algún punto entre ellos. Nombra una cosa que encaje justo ahí y no dice nada más. Los demás lo hablan y se ponen de acuerdo en un punto. Entonces se descubre la marca y el dispositivo pasa a la siguiente persona. Jugáis juntos, no unos contra otros, y no hay puntos: lo mejor es hablar de por qué lo veis así.',
    'Dos turnos cada uno', 'Solo opuestos sencillos, para jugar con niños', 'Empezar', 'Turno {n} de {m}',
    'Solo tú ves la marca. Piensa en algo que encaje justo ahí.', 'Marca', 'Otros opuestos', 'Cambiado. Mira otra vez.', '¿Dónde va?', '{name} nombra una cosa en voz alta y no dice nada más.', 'Los demás lo hablan y se ponen de acuerdo en un punto.', 'Vuestro punto entre «{low}» y «{high}»', '{n} de {m}, contando desde «{low}»', 'Hacia «{low}»', 'Hacia «{high}»', 'Descubrir la marca', '{name} mira otra vez', 'Volver',
    'Vuestro punto', 'Vuestro punto y la marca', '¡Justo ahí!', '¡Muy cerca!', 'No muy lejos', 'Bastante separados', '¿En qué pensabas, {name}?', 'Sigue {name}', 'Ver el resumen', 'Vuestra partida', 'Así de cerca estuvisteis:', 'Todas las marcas están descubiertas.'
  ],
  fr: [
    'Quelque part entre les deux', 'Une personne voit un endroit entre deux contraires et nomme une chose qui y a sa place. Les autres trouveront-ils l’endroit ?',
    'Inscrivez qui joue. Une personne prend l’appareil et voit deux contraires, par exemple froid et brûlant, et un repère quelque part entre les deux. Elle nomme une chose qui a sa place exactement là et ne dit rien de plus. Les autres en discutent et se mettent d’accord sur un endroit. Puis le repère est dévoilé et l’appareil passe à la suite. Vous jouez ensemble, pas les uns contre les autres, et sans points : le meilleur moment, c’est de discuter de vos raisons.',
    'Deux tours chacun', 'Seulement des contraires simples, bien pour les enfants', 'Commencer', 'Tour {n} sur {m}',
    'Toi seul(e) vois le repère. Pense à une chose qui a sa place exactement là.', 'Repère', 'Autres contraires', 'Changé. Regarde encore une fois.', 'Où est sa place ?', '{name} nomme une chose à voix haute et ne dit rien de plus.', 'Les autres en discutent et se mettent d’accord sur un endroit.', 'Votre endroit entre « {low} » et « {high} »', '{n} sur {m}, compté depuis « {low} »', 'Vers « {low} »', 'Vers « {high} »', 'Dévoiler le repère', '{name} regarde encore', 'Retour',
    'Votre endroit', 'Votre endroit et le repère', 'Exactement là !', 'Tout près !', 'Pas très loin', 'Assez loin l’un de l’autre', 'À quoi pensais-tu, {name} ?', 'Au tour de {name}', 'Voir le bilan', 'Votre partie', 'Voilà à quel point vous étiez proches :', 'Tous les repères sont dévoilés.'
  ],
  ru: [
    'Где-то между', 'Один видит место между двумя противоположностями и называет то, что подходит именно туда. Найдут ли остальные это место?',
    'Впишите, кто играет. Один берёт устройство и видит две противоположности, например «холодное» и «горячее», и метку где-то между ними. Он называет что-то одно, что подходит именно туда, и больше ничего не говорит. Остальные обсуждают и вместе выбирают место. Потом метка раскрывается, и устройство идёт дальше. Вы играете вместе, а не друг против друга, и очков нет: самое интересное — обсудить, почему вы так думаете.',
    'По два хода каждому', 'Только простые противоположности, подходит для детей', 'Начать', 'Ход {n} из {m}',
    'Метку видишь только ты. Придумай то, что подходит именно туда.', 'Метка', 'Другие противоположности', 'Заменено. Посмотри ещё раз.', 'Где этому место?', '{name} вслух называет что-то одно и больше ничего не говорит.', 'Остальные обсуждают и вместе выбирают место.', 'Ваше место между «{low}» и «{high}»', '{n} из {m}, считая от «{low}»', 'В сторону «{low}»', 'В сторону «{high}»', 'Раскрыть метку', 'Посмотреть ещё раз: {name}', 'Назад',
    'Ваше место', 'Ваше место и метка', 'Точно в цель!', 'Очень близко!', 'Недалеко', 'Довольно далеко', 'О чём был твой намёк, {name}?', 'Дальше: {name}', 'Посмотреть итог', 'Ваша игра', 'Вот как близко вы были:', 'Все метки раскрыты.'
  ],
  'zh-Hans': [
    '介于两者之间', '一个人看到两个相反词之间的某个位置，说出一样正好属于那里的东西。其他人能找到这个位置吗？',
    '先填写谁来玩。一个人拿着设备，看到两个相反的词，比如“冷”和“热”，以及两者之间的一个标记。他说出一样正好属于那里的东西，别的什么都不说。其他人商量后一起选定一个位置。然后揭晓标记，把设备交给下一个人。大家一起合作，不是互相比赛，也没有分数：最有意思的是聊聊为什么这样想。',
    '每人两次', '只用简单的相反词，适合孩子', '开始', '第{n}轮，共{m}轮',
    '只有你能看到标记。想一样正好属于那里的东西。', '标记', '换一组词', '已更换，请再看一次。', '它该放在哪里？', '{name}大声说出一样东西，别的都不说。', '其他人商量后一起选定位置。', '你们选的位置，在“{low}”和“{high}”之间', '从“{low}”数起第{n}格，共{m}格', '靠近“{low}”', '靠近“{high}”', '揭晓标记', '{name}再看一次', '返回',
    '你们的位置', '你们的位置就是标记', '正好就在那里！', '非常接近！', '离得不远', '差得有点远', '{name}，你当时想的是什么？', '轮到{name}', '回顾', '这一局的回顾', '你们有多接近：', '所有标记都已揭晓。'
  ],
  ko: [
    '그 사이 어딘가', '한 사람이 두 반대말 사이의 한 자리를 보고, 바로 거기에 어울리는 것을 하나 말해요. 다른 사람들이 그 자리를 찾을 수 있을까요?',
    '누가 하는지 적으세요. 한 사람이 기기를 들고 ‘차가운’과 ‘뜨거운’ 같은 두 반대말과 그 사이 어딘가에 있는 표시를 봐요. 바로 거기에 어울리는 것을 하나 말하고 더는 말하지 않아요. 다른 사람들은 의논해서 한 자리를 골라요. 그다음 표시를 공개하고 기기를 다음 사람에게 넘겨요. 서로 겨루지 않고 함께하는 놀이이고 점수도 없어요. 왜 그렇게 생각하는지 이야기하는 것이 가장 재미있어요.',
    '한 사람이 두 번씩', '쉬운 반대말만, 어린이와 하기 좋아요', '시작', '{m}번 중 {n}번째',
    '표시는 나만 볼 수 있어요. 바로 거기에 어울리는 것을 하나 생각하세요.', '표시', '다른 반대말', '바꿨어요. 다시 한 번 보세요.', '어디에 어울릴까요?', '하나를 소리 내어 말하고 더는 말하지 않아요: {name}', '다른 사람들은 의논해서 한 자리를 골라요.', '‘{low}’과(와) ‘{high}’ 사이에서 고른 자리', '‘{low}’ 쪽에서 {n}번째, 모두 {m}칸', '‘{low}’ 쪽으로', '‘{high}’ 쪽으로', '표시 공개', '다시 보기: {name}', '뒤로',
    '고른 자리', '고른 자리와 표시', '딱 맞았어요!', '아주 가까워요!', '멀지 않아요', '꽤 떨어져 있어요', '무엇을 생각했나요, {name}?', '다음: {name}', '돌아보기', '오늘의 놀이', '이만큼 가까웠어요:', '모든 표시를 공개했어요.'
  ],
  ja: [
    'その間のどこか', '一人が、反対の言葉の間にあるしるしを見て、そこにぴったりのものを一つ言います。ほかの人は場所を当てられるでしょうか。',
    '遊ぶ人の名前を入れます。一人が端末を持ち、「冷たい」と「熱い」のような反対の言葉と、その間のどこかにあるしるしを見ます。そこにぴったりのものを一つだけ言い、あとは何も言いません。ほかの人は相談して、場所を一つ決めます。それからしるしを見せて、端末を次の人に渡します。競争ではなく、みんなで力を合わせる遊びで、点数はありません。どうしてそう思うのかを話すのがいちばんの楽しみです。',
    '一人2回ずつ', 'やさしい言葉だけ（子ども向き）', 'はじめる', '{m}回中{n}回目',
    'しるしが見えるのはあなただけ。そこにぴったりのものを一つ考えてください。', 'しるし', '別の言葉にする', '変えました。もう一度見てください。', 'どのあたり？', '{name}さんは声に出して一つだけ言い、あとは何も言いません。', 'ほかの人は相談して、場所を一つ決めます。', '「{low}」と「{high}」の間で選んだ場所', '「{low}」から数えて{m}のうち{n}番目', '「{low}」のほうへ', '「{high}」のほうへ', 'しるしを見る', '{name}さんがもう一度見る', '戻る',
    '選んだ場所', '選んだ場所としるし', 'ぴったり！', 'とても近い！', 'そう遠くない', 'かなり離れている', '{name}さん、どう考えましたか？', '次は{name}さん', 'ふり返る', '今回のふり返り', 'こんなに近づきました：', 'すべてのしるしを見ました。'
  ],
  ar: [
    'في مكان ما بينهما', 'يرى أحدكم موضعًا بين ضدين ويذكر شيئًا ينتمي إلى ذلك الموضع تمامًا. فهل يجد الآخرون الموضع؟',
    'اكتبوا أسماء اللاعبين. يأخذ أحدكم الجهاز فيرى ضدين، مثل بارد وساخن، وعلامة في مكان ما بينهما. يذكر شيئًا واحدًا ينتمي إلى ذلك الموضع تمامًا ولا يقول غير ذلك. يتشاور الآخرون ويتفقون على موضع. ثم تُكشف العلامة وينتقل الجهاز إلى التالي. تلعبون معًا لا بعضكم ضد بعض، ولا توجد نقاط: أجمل ما في اللعبة هو الحديث عن سبب رأيكم.',
    'دوران لكل واحد', 'أضداد سهلة فقط، مناسبة للأطفال', 'ابدأ', 'الدور {n} من {m}',
    'أنت وحدك ترى العلامة. فكّر في شيء ينتمي إلى هذا الموضع تمامًا.', 'العلامة', 'ضدان آخران', 'تم التبديل. انظر مرة أخرى.', 'أين موضعه؟', 'الدور على {name}: شيء واحد بصوت عالٍ ولا كلمة أخرى.', 'يتشاور الآخرون ويتفقون على موضع.', 'موضعكم بين «{low}» و«{high}»', '{n} من {m} بدءًا من «{low}»', 'نحو «{low}»', 'نحو «{high}»', 'اكشف العلامة', 'نظرة أخرى: {name}', 'رجوع',
    'موضعكم', 'موضعكم والعلامة معًا', 'في الموضع تمامًا!', 'قريب جدًا!', 'ليس بعيدًا', 'المسافة كبيرة', 'بماذا كنت تفكر يا {name}؟', 'التالي: {name}', 'نظرة إلى الوراء', 'لعبتكم', 'هكذا اقتربتم:', 'كُشفت كل العلامات.'
  ],
  pt: [
    'Em algum lugar no meio', 'Uma pessoa vê um ponto entre dois opostos e diz uma coisa que combina bem ali. Será que os outros encontram o ponto?',
    'Escrevam quem vai jogar. Uma pessoa pega o aparelho e vê dois opostos, por exemplo frio e quente, e uma marca em algum lugar entre eles. Ela diz uma coisa que combina exatamente ali e não fala mais nada. Os outros conversam e escolhem juntos um ponto. Então a marca é revelada e o aparelho segue adiante. Vocês jogam juntos, não uns contra os outros, e não há pontos: o melhor é conversar sobre por que vocês pensam assim.',
    'Duas vezes cada um', 'Só opostos simples, bom para crianças', 'Começar', 'Vez {n} de {m}',
    'Só você vê a marca. Pense em uma coisa que combine exatamente ali.', 'Marca', 'Outros opostos', 'Trocado. Olhe de novo.', 'Onde isso fica?', '{name} diz uma coisa em voz alta e não fala mais nada.', 'Os outros conversam e escolhem juntos um ponto.', 'O ponto de vocês entre “{low}” e “{high}”', '{n} de {m}, contando de “{low}”', 'Para o lado de “{low}”', 'Para o lado de “{high}”', 'Revelar a marca', '{name} olha de novo', 'Voltar',
    'O ponto de vocês', 'O ponto de vocês e a marca', 'Bem no lugar!', 'Muito perto!', 'Não tão longe', 'Bem distantes', 'No que você pensou, {name}?', 'Agora é {name}', 'Ver o resumo', 'O jogo de vocês', 'Vocês chegaram perto assim:', 'Todas as marcas foram reveladas.'
  ],
  it: [
    'Da qualche parte nel mezzo', 'Una persona vede un punto tra due opposti e nomina una cosa che sta proprio lì. Gli altri troveranno il punto?',
    'Scrivete chi gioca. Una persona prende il dispositivo e vede due opposti, per esempio freddo e bollente, e un segno da qualche parte tra i due. Nomina una cosa che sta proprio lì e non dice altro. Gli altri ne parlano e scelgono insieme un punto. Poi il segno si scopre e il dispositivo passa avanti. Giocate insieme, non gli uni contro gli altri, e non ci sono punti da contare: il bello è parlare del perché la vedete così.',
    'Due turni a testa', 'Solo opposti semplici, adatti ai bambini', 'Inizia', 'Turno {n} di {m}',
    'Solo tu vedi il segno. Pensa a una cosa che sta proprio lì.', 'Segno', 'Altri opposti', 'Cambiato. Guarda di nuovo.', 'Dove va messo?', '{name} nomina una cosa ad alta voce e non dice altro.', 'Gli altri ne parlano e scelgono insieme un punto.', 'Il vostro punto tra «{low}» e «{high}»', '{n} di {m}, contando da «{low}»', 'Verso «{low}»', 'Verso «{high}»', 'Scopri il segno', '{name} guarda di nuovo', 'Indietro',
    'Il vostro punto', 'Il vostro punto e il segno', 'Proprio lì!', 'Vicinissimo!', 'Non lontano', 'Piuttosto distanti', 'A che cosa pensavi, {name}?', 'Tocca a {name}', 'Riepilogo', 'La vostra partita', 'Ecco quanto eravate vicini:', 'Tutti i segni sono scoperti.'
  ],
  pl: [
    'Gdzieś pomiędzy', 'Jedna osoba widzi miejsce między dwoma przeciwieństwami i podaje coś, co pasuje dokładnie tam. Czy pozostali znajdą to miejsce?',
    'Wpiszcie, kto gra. Jedna osoba bierze urządzenie i widzi dwa przeciwieństwa, na przykład zimne i gorące, oraz znak gdzieś pomiędzy nimi. Podaje jedną rzecz, która pasuje dokładnie tam, i nic więcej nie mówi. Pozostali naradzają się i wspólnie wybierają miejsce. Potem znak zostaje odkryty, a urządzenie wędruje dalej. Gracie razem, a nie przeciwko sobie, i nie ma punktów: najlepsza jest rozmowa o tym, dlaczego tak myślicie.',
    'Każdy dwa razy', 'Tylko proste przeciwieństwa, dla dzieci', 'Zaczynamy', 'Kolejka {n} z {m}',
    'Tylko ty widzisz znak. Wymyśl coś, co pasuje dokładnie tam.', 'Znak', 'Inne przeciwieństwa', 'Zamienione. Spójrz jeszcze raz.', 'Gdzie to pasuje?', '{name} głośno podaje jedną rzecz i nic więcej nie mówi.', 'Pozostali naradzają się i wspólnie wybierają miejsce.', 'Wasze miejsce między „{low}” a „{high}”', '{n} z {m}, licząc od „{low}”', 'W stronę „{low}”', 'W stronę „{high}”', 'Odkryj znak', '{name} patrzy jeszcze raz', 'Wstecz',
    'Wasze miejsce', 'Wasze miejsce i znak', 'Dokładnie tam!', 'Bardzo blisko!', 'Niedaleko', 'Spory kawałek dalej', 'Skąd ten pomysł, {name}?', 'Teraz {name}', 'Podsumowanie', 'Wasza gra', 'Tak blisko byliście:', 'Wszystkie znaki są odkryte.'
  ],
  tr: [
    'Arada Bir Yerde', 'Biri iki zıt şeyin arasında bir yer görür ve tam oraya uyan bir şey söyler. Diğerleri yeri bulabilecek mi?',
    'Kimlerin oynadığını yazın. Bir kişi cihazı alır, soğuk ve sıcak gibi iki zıt sözü ve aralarında bir yerdeki işareti görür. Tam oraya uyan tek bir şey söyler ve başka bir şey demez. Diğerleri konuşup birlikte bir yer seçer. Sonra işaret açılır ve cihaz sıradakine geçer. Birbirinize karşı değil, birlikte oynarsınız ve puan yoktur: en güzeli, neden öyle düşündüğünüzü konuşmaktır.',
    'Herkese iki sıra', 'Yalnızca basit zıtlıklar, çocuklara uygun', 'Başla', 'Tur {n} / {m}',
    'İşareti yalnızca sen görüyorsun. Tam oraya uyan bir şey düşün.', 'İşaret', 'Başka zıtlıklar', 'Değişti. Bir kez daha bak.', 'Yeri neresi?', '{name} yüksek sesle tek bir şey söyler, başka bir şey demez.', 'Diğerleri konuşup birlikte bir yer seçer.', '“{low}” ile “{high}” arasında seçtiğiniz yer', '“{low}” tarafından sayınca {n} / {m}', '“{low}” yönüne', '“{high}” yönüne', 'İşareti aç', 'Yeniden bakacak: {name}', 'Geri',
    'Sizin yeriniz', 'Sizin yeriniz ve işaret', 'Tam orası!', 'Çok yakın!', 'Uzak değil', 'Epey uzak', 'Aklında ne vardı, {name}?', 'Sıradaki: {name}', 'Geriye bakış', 'Oyununuz', 'Şu kadar yaklaştınız:', 'Bütün işaretler açıldı.'
  ],
  uk: [
    'Десь посередині', 'Одна людина бачить місце між двома протилежностями й називає те, що пасує саме туди. Чи знайдуть решта це місце?',
    'Впишіть, хто грає. Одна людина бере пристрій і бачить дві протилежності, наприклад «холодне» й «гаряче», та позначку десь між ними. Вона називає щось одне, що пасує саме туди, і більше нічого не каже. Решта радиться й разом обирає місце. Потім позначка розкривається, і пристрій іде далі. Ви граєте разом, а не одне проти одного, і балів немає: найцікавіше — поговорити, чому ви так думаєте.',
    'По два ходи кожному', 'Лише прості протилежності, підходить для дітей', 'Почати', 'Хід {n} з {m}',
    'Позначку бачиш лише ти. Вигадай те, що пасує саме туди.', 'Позначка', 'Інші протилежності', 'Замінено. Подивися ще раз.', 'Де цьому місце?', '{name} вголос називає щось одне й більше нічого не каже.', 'Решта радиться й разом обирає місце.', 'Ваше місце між «{low}» і «{high}»', '{n} з {m}, якщо рахувати від «{low}»', 'У бік «{low}»', 'У бік «{high}»', 'Розкрити позначку', 'Подивитися ще раз: {name}', 'Назад',
    'Ваше місце', 'Ваше місце й позначка', 'Точно там!', 'Дуже близько!', 'Недалеко', 'Досить далеко', 'Про що був твій натяк, {name}?', 'Далі: {name}', 'Підсумок', 'Ваша гра', 'Ось як близько ви були:', 'Усі позначки розкрито.'
  ],
  hi: [
    'बीच में कहीं', 'एक व्यक्ति दो उलटी बातों के बीच एक जगह देखता है और ठीक वहाँ बैठने वाली कोई चीज़ बताता है। क्या बाकी लोग वह जगह ढूँढ पाएँगे?',
    'लिखें कि कौन-कौन खेल रहा है। एक व्यक्ति डिवाइस लेता है और दो उलटी बातें देखता है, जैसे ठंडा और गरम, और उनके बीच कहीं एक निशान। वह ठीक वहाँ बैठने वाली एक चीज़ बताता है और इसके अलावा कुछ नहीं कहता। बाकी लोग बात करके मिलकर एक जगह चुनते हैं। फिर निशान खुलता है और डिवाइस आगे बढ़ता है। आप सब साथ खेलते हैं, एक-दूसरे के ख़िलाफ़ नहीं, और कोई अंक नहीं हैं: सबसे मज़ेदार है यह बात करना कि आप ऐसा क्यों सोचते हैं।',
    'हर किसी की दो बारी', 'सिर्फ़ आसान उलटी बातें, बच्चों के लिए अच्छी', 'शुरू करें', 'बारी {n}, कुल {m}',
    'निशान सिर्फ़ आपको दिख रहा है। ठीक वहाँ बैठने वाली कोई चीज़ सोचें।', 'निशान', 'दूसरी उलटी बातें', 'बदल दिया गया। फिर से देखें।', 'यह कहाँ बैठेगा?', '{name} ज़ोर से एक चीज़ बताएँ और कुछ न कहें।', 'बाकी लोग बात करके मिलकर एक जगह चुनें।', '“{low}” और “{high}” के बीच आपकी जगह', '“{low}” से गिनने पर {m} में से {n}', '“{low}” की ओर', '“{high}” की ओर', 'निशान खोलें', '{name} फिर से देखें', 'वापस',
    'आपकी जगह', 'आपकी जगह और निशान', 'बिल्कुल वहीं!', 'बहुत पास!', 'ज़्यादा दूर नहीं', 'काफ़ी दूर', '{name}, आपने क्या सोचा था?', 'अब {name}', 'पीछे मुड़कर देखें', 'आपका खेल', 'आप इतने पास पहुँचे:', 'सभी निशान खुल गए।'
  ]
} satisfies Record<string, Row>;

export const messages: GameMessages = withPartyMessages(Object.fromEntries(Object.entries(ROWS).map(([locale, row]) => [locale, Object.fromEntries(KEYS.map((k, i) => [k, row[i] as string]))])));
