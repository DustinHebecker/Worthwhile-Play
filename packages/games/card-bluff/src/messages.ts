import { withCardMessages } from '@wp/cards';
import type { GameMessages } from '@wp/game-core';
import { withPartyMessages } from '@wp/party/messages';

/**
 * The game under the name people use for it, in all 16 UI locales, one row per language in the order of `KEYS`. Names, numbers
 * and ranks stand before a colon or after "×", so that no sentence depends on case, gender or number.
 */
const KEYS = [
  'title', 'tagline', 'rules', 'result.completed',
  'setup.house', 'opt.claims', 'claims.up', 'claims.same', 'opt.deck', 'deck.32', 'deck.52', 'opt.doubts',
  'claim', 'shown.true', 'shown.lie', 'shown.takes',
  'table.name', 'table.pile', 'table.doubts', 'table.round', 'table.earlier',
  'btn.deal', 'btn.doubt', 'btn.look', 'btn.back', 'btn.believe', 'btn.hide', 'btn.lay', 'btn.called', 'btn.next', 'btn.stop',
  'who.title', 'look.title', 'last.title',
  'turn.choose', 'turn.as', 'turn.rank', 'turn.free',
  'over.out', 'over.limit', 'over.ended'
] as const;

const ROWS: Readonly<Record<string, readonly string[]>> = {
  en: [
    'Cheat', 'Lay cards face down and say what they are. True or not? Anybody may doubt it.',
    'Whoever gets rid of all cards first wins. All cards are dealt. When it is your turn, lay one to four cards face down; the device tells the table how many of which rank you claim. You may bluff. Until the next cards are laid, anybody may doubt: simply call out, and somebody presses “I doubt it!”. Then the cards are turned over. If the claim was true, the doubter takes the pile; if not, whoever laid them takes it.',
    'The cards are put away.',
    'House rules', 'What has to be claimed', 'The next higher rank every turn', 'The same rank until somebody doubts', 'Pack', '32 cards', '52 cards', 'The round ends after this many doubts at the latest; then the fewest cards win',
    '{name}: {n} × {rank}', '{name}: that was true!', '{name}: that was a bluff!', 'Takes the pile: {name} (+{n})',
    'On the table', 'Pile: {n}', 'Doubts: {n} of {max}', 'Round {n}', 'Before that',
    'Deal the cards', 'I doubt it!', 'Look at my cards again', 'Back', 'We all believe it', 'Hide my cards', 'Lay {n} × {rank}', 'Stop! This is doubted', 'Another round', 'Stop here',
    'Who called first?', 'Who wants to look?', '{name}: those were the last cards. Does anybody doubt it?',
    'Choose one to {n} cards.', 'Chosen: {n}. What do you say they are?', 'You have to claim: {rank}', 'You begin. Choose cards and claim any rank.',
    '{name}: all cards gone. Round won!', 'The round is over. Fewest cards: {names}', 'Thanks for playing together.'
  ],
  de: [
    'Schummeln', 'Karten verdeckt legen und sagen, was es ist. Wahr oder nicht? Jeder darf zweifeln.',
    'Wer zuerst alle Karten los ist, gewinnt. Alle Karten werden verteilt. Bist du dran, legst du eine bis vier Karten verdeckt; das Gerät sagt dem Tisch, wie viele von welchem Wert du ansagst. Du darfst schwindeln. Bis die nächsten Karten liegen, darf jeder zweifeln: einfach rufen, und jemand drückt „Glaub ich nicht!“. Dann werden die Karten aufgedeckt. Stimmt die Ansage, nimmt der Zweifler den Stapel, sonst der, der gelegt hat.',
    'Die Karten sind weggeräumt.',
    'Hausregeln', 'Was angesagt wird', 'Jedes Mal der nächsthöhere Wert', 'Derselbe Wert, bis jemand zweifelt', 'Blatt', '32 Karten', '52 Karten', 'Spätestens nach so vielen Zweifeln endet die Runde; dann gewinnen die wenigsten Karten',
    '{name}: {n} × {rank}', '{name}: Das war die Wahrheit!', '{name}: Das war geschummelt!', 'Nimmt den Stapel: {name} (+{n})',
    'Auf dem Tisch', 'Stapel: {n}', 'Zweifel: {n} von {max}', 'Runde {n}', 'Davor',
    'Karten austeilen', 'Glaub ich nicht!', 'Meine Karten noch mal ansehen', 'Zurück', 'Wir glauben es alle', 'Karten verdecken', '{n} × {rank} legen', 'Halt! Das wird bezweifelt', 'Noch eine Runde', 'Aufhören',
    'Wer hat zuerst gerufen?', 'Wer möchte nachsehen?', '{name}: Das waren die letzten Karten. Zweifelt jemand?',
    'Wähle eine bis {n} Karten.', 'Gewählt: {n}. Als was sagst du sie an?', 'Du musst ansagen: {rank}', 'Du fängst an. Wähle Karten und sage einen Wert an.',
    '{name}: alle Karten weg. Runde gewonnen!', 'Die Runde ist vorbei. Am wenigsten Karten: {names}', 'Schön, dass ihr zusammen gespielt habt.'
  ],
  nl: [
    'Liegen', 'Leg kaarten gedekt neer en zeg wat het is. Waar of niet? Iedereen mag twijfelen.',
    'Wie als eerste al zijn kaarten kwijt is, wint. Alle kaarten worden gedeeld. Ben je aan de beurt, dan leg je één tot vier kaarten gedekt neer; het apparaat zegt de tafel hoeveel van welke waarde je noemt. Je mag bluffen. Tot de volgende kaarten liggen, mag iedereen twijfelen: roep gewoon, en iemand drukt op “Geloof ik niet!”. Dan worden de kaarten omgedraaid. Klopt het, dan pakt de twijfelaar de stapel, anders degene die ze neerlegde.',
    'De kaarten zijn opgeruimd.',
    'Huisregels', 'Wat je moet noemen', 'Elke beurt de volgende hogere waarde', 'Dezelfde waarde tot iemand twijfelt', 'Spel kaarten', '32 kaarten', '52 kaarten', 'Uiterlijk na zoveel keer twijfelen eindigt de ronde; dan winnen de minste kaarten',
    '{name}: {n} × {rank}', '{name}: dat was waar!', '{name}: dat was gelogen!', 'Pakt de stapel: {name} (+{n})',
    'Op tafel', 'Stapel: {n}', 'Twijfels: {n} van {max}', 'Ronde {n}', 'Daarvoor',
    'Kaarten delen', 'Geloof ik niet!', 'Mijn kaarten nog eens bekijken', 'Terug', 'We geloven het allemaal', 'Kaarten verbergen', '{n} × {rank} leggen', 'Stop! Iemand twijfelt', 'Nog een ronde', 'Stoppen',
    'Wie riep het eerst?', 'Wie wil er kijken?', '{name}: dat waren de laatste kaarten. Twijfelt er iemand?',
    'Kies één tot {n} kaarten.', 'Gekozen: {n}. Wat zeg je dat het is?', 'Je moet noemen: {rank}', 'Jij begint. Kies kaarten en noem een waarde.',
    '{name}: alle kaarten weg. Ronde gewonnen!', 'De ronde is voorbij. De minste kaarten: {names}', 'Leuk dat jullie samen gespeeld hebben.'
  ],
  es: [
    'Mentiroso', 'Pon cartas boca abajo y di qué son. ¿Verdad o mentira? Cualquiera puede dudar.',
    'Gana quien se queda primero sin cartas. Se reparten todas. En tu turno pones de una a cuatro cartas boca abajo; el dispositivo dice a la mesa cuántas y de qué valor anuncias. Puedes mentir. Hasta que se pongan las siguientes, cualquiera puede dudar: basta con decirlo, y alguien pulsa «¡No me lo creo!». Entonces se descubren las cartas. Si era verdad, quien dudó se lleva el montón; si no, quien las puso.',
    'Las cartas están guardadas.',
    'Reglas de la casa', 'Qué hay que anunciar', 'Cada vez el valor siguiente', 'El mismo valor hasta que alguien dude', 'Baraja', '32 cartas', '52 cartas', 'La ronda acaba como mucho tras estas dudas; entonces gana quien tenga menos cartas',
    '{name}: {n} × {rank}', '{name}: ¡era verdad!', '{name}: ¡era mentira!', 'Se lleva el montón: {name} (+{n})',
    'Sobre la mesa', 'Montón: {n}', 'Dudas: {n} de {max}', 'Ronda {n}', 'Antes',
    'Repartir', '¡No me lo creo!', 'Volver a ver mis cartas', 'Volver', 'Todos lo creemos', 'Ocultar mis cartas', 'Poner {n} × {rank}', '¡Alto! Alguien lo duda', 'Otra ronda', 'Dejarlo aquí',
    '¿Quién lo dijo primero?', '¿Quién quiere mirar?', '{name}: eran las últimas cartas. ¿Alguien lo duda?',
    'Elige de una a {n} cartas.', 'Elegidas: {n}. ¿Qué dices que son?', 'Tienes que anunciar: {rank}', 'Empiezas tú. Elige cartas y anuncia un valor.',
    '{name}: sin cartas. ¡Ronda ganada!', 'La ronda ha terminado. Con menos cartas: {names}', 'Gracias por jugar en compañía.'
  ],
  fr: [
    'Menteur', 'Posez des cartes face cachée et dites ce que c’est. Vrai ou faux ? Tout le monde peut douter.',
    'Qui n’a plus de cartes en premier gagne. Toutes les cartes sont distribuées. À votre tour, posez une à quatre cartes face cachée ; l’appareil dit à la table combien vous en annoncez et de quelle valeur. Vous pouvez mentir. Tant que les cartes suivantes ne sont pas posées, tout le monde peut douter : il suffit de le dire, et quelqu’un appuie sur « Menteur ! ». On retourne alors les cartes. Si l’annonce était vraie, la personne qui a douté prend la pile ; sinon, celle qui les a posées.',
    'Les cartes sont rangées.',
    'Règles maison', 'Ce qu’il faut annoncer', 'À chaque tour la valeur suivante', 'La même valeur jusqu’à un doute', 'Jeu de cartes', '32 cartes', '52 cartes', 'La manche finit au plus tard après tant de doutes ; le moins de cartes gagne alors',
    '{name} : {n} × {rank}', '{name} : c’était vrai !', '{name} : c’était un mensonge !', 'Prend la pile : {name} (+{n})',
    'Sur la table', 'Pile : {n}', 'Doutes : {n} sur {max}', 'Manche {n}', 'Avant cela',
    'Distribuer', 'Menteur !', 'Revoir mes cartes', 'Retour', 'Tout le monde y croit', 'Cacher mes cartes', 'Poser {n} × {rank}', 'Stop ! Quelqu’un doute', 'Encore une manche', 'S’arrêter là',
    'Qui l’a dit en premier ?', 'Qui veut regarder ?', '{name} : c’étaient les dernières cartes. Quelqu’un en doute ?',
    'Choisissez une à {n} cartes.', 'Choisies : {n}. Qu’annoncez-vous ?', 'Vous devez annoncer : {rank}', 'Vous commencez. Choisissez des cartes et annoncez une valeur.',
    '{name} : plus de cartes. Manche gagnée !', 'La manche est finie. Le moins de cartes : {names}', 'Merci d’avoir joué ensemble.'
  ],
  ru: [
    'Верю — не верю', 'Кладите карты рубашкой вверх и говорите, что это. Правда или нет? Усомниться может каждый.',
    'Выигрывает тот, кто первым избавится от карт. Раздаётся вся колода. В свой ход положите от одной до четырёх карт рубашкой вверх; устройство сообщит всем, сколько карт и какого достоинства вы заявили. Можно обманывать. Пока не легли следующие карты, каждый может не поверить: просто скажите вслух, и кто-нибудь нажмёт «Не верю!». Тогда карты открывают. Если это правда, все карты забирает тот, кто не поверил, если нет, то тот, кто их положил.',
    'Карты убраны.',
    'Домашние правила', 'Что заявлять', 'Каждый раз следующее достоинство', 'Одно и то же, пока кто-нибудь не усомнится', 'Колода', '32 карты', '52 карты', 'Раунд кончается не позже чем после стольких проверок; побеждает тот, у кого меньше карт',
    '{name}: {n} × {rank}', '{name}: это была правда!', '{name}: это был обман!', 'Карты забирает: {name} (+{n})',
    'На столе', 'Стопка: {n}', 'Проверки: {n} из {max}', 'Раунд {n}', 'До этого',
    'Раздать карты', 'Не верю!', 'Ещё раз посмотреть свои карты', 'Назад', 'Все верим', 'Скрыть мои карты', 'Положить {n} × {rank}', 'Стоп! Кто-то не верит', 'Ещё раунд', 'Закончить',
    'Кто сказал первым?', 'Кто хочет посмотреть?', '{name}: это были последние карты. Кто-нибудь не верит?',
    'Выберите карты, от одной до {n}.', 'Выбрано: {n}. Что вы заявляете?', 'Нужно заявить: {rank}', 'Вы начинаете. Выберите карты и заявите достоинство.',
    '{name}: карт больше нет, раунд выигран!', 'Раунд окончен. Меньше всего карт: {names}', 'Спасибо, что играли вместе.'
  ],
  'zh-Hans': [
    '吹牛', '把牌扣着出，再说是什么牌。是真是假？谁都可以质疑。',
    '最先出完牌的人获胜。所有的牌都发完。轮到你时，扣着出一到四张牌，设备会告诉大家你说的是几张什么牌。可以吹牛。在下一手牌打出之前，谁都可以质疑：喊一声，有人按“我不信！”就行。这时翻开那些牌：如果是真的，质疑的人收走整堆牌；如果是假的，出牌的人收走。',
    '牌已经收好了。',
    '自定规则', '要报的点数', '每次报大一级的点数', '一直报同一点数，直到有人质疑', '一副牌', '32张', '52张', '最多质疑这么多次后本轮结束，手牌最少者获胜',
    '{name}：{n} × {rank}', '{name}：说的是真话！', '{name}：是吹牛！', '收走牌堆：{name}（+{n}）',
    '桌面', '牌堆：{n}', '质疑：{n}/{max}', '第{n}轮', '在这之前',
    '发牌', '我不信！', '再看看我的牌', '返回', '大家都信', '盖住我的牌', '出 {n} × {rank}', '等等！有人不信', '再来一轮', '到此为止',
    '谁先喊的？', '谁想看牌？', '{name}：这是最后的牌了。有人不信吗？',
    '请选一到{n}张牌。', '已选：{n}。你说它们是什么？', '这次要报：{rank}', '由你开始。选好牌，报一个点数。',
    '{name}：牌出完了，赢得这一轮！', '本轮结束。手牌最少：{names}', '谢谢大家一起玩。'
  ],
  ko: [
    '다우트', '카드를 뒤집어 내고 무엇인지 말하세요. 진짜일까요? 누구나 의심할 수 있어요.',
    '카드를 가장 먼저 다 내는 사람이 이겨요. 카드는 모두 나눠 줘요. 차례가 되면 카드를 한 장에서 네 장까지 뒤집어 내고, 기기가 몇 장을 무엇이라고 했는지 모두에게 알려요. 거짓말해도 돼요. 다음 카드가 나오기 전까지 누구나 의심할 수 있어요. 소리 내어 말하면 누군가 ‘다우트!’를 누르고 카드를 펼쳐요. 진짜였으면 의심한 사람이, 거짓이었으면 낸 사람이 더미를 모두 가져가요.',
    '카드를 정리했어요.',
    '우리 집 규칙', '무엇이라고 말하나', '차례마다 하나씩 높은 숫자', '누가 의심할 때까지 같은 숫자', '카드 한 벌', '32장', '52장', '늦어도 이만큼 의심하면 판이 끝나고, 카드가 가장 적은 사람이 이겨요',
    '{name}: {rank} × {n}', '{name}: 진짜였어요!', '{name}: 거짓말이었어요!', '더미를 가져가는 사람: {name} (+{n})',
    '테이블 위', '더미: {n}', '의심: {max}번 중 {n}번', '{n}번째 판', '그 전에',
    '카드 나누기', '다우트!', '내 카드 다시 보기', '뒤로', '모두 믿어요', '내 카드 가리기', '{rank} × {n} 내기', '잠깐! 의심하는 사람이 있어요', '한 판 더', '여기까지',
    '누가 먼저 말했나요?', '누가 볼까요?', '{name}: 마지막 카드였어요. 의심하는 사람 있나요?',
    '한 장에서 {n}장까지 고르세요.', '고른 카드: {n}. 무엇이라고 할까요?', '이번에 말할 카드: {rank}', '먼저 시작하세요. 카드를 고르고 숫자를 말하세요.',
    '{name}: 카드를 다 냈어요. 승리!', '판이 끝났어요. 가장 적게 남은 사람: {names}', '함께 놀아 주셔서 고마워요.'
  ],
  ja: [
    'ダウト', 'カードを裏向きに出して、何のカードかを宣言します。本当かな？だれでも疑えます。',
    '最初に手札をなくした人の勝ちです。カードは全部配ります。自分の番には1〜4枚を裏向きに出し、何を何枚出したと言ったかを端末がみんなに伝えます。うそをついてもかまいません。次のカードが出るまで、だれでも疑えます。声に出して言い、だれかが「ダウト！」を押すと、カードが表になります。本当だったら疑った人が、うそだったら出した人が、場のカードを全部引き取ります。',
    'カードを片付けました。',
    'ローカルルール', '宣言する数字', '番ごとに1つずつ上がる', 'だれかが疑うまで同じ数字', 'トランプ', '32枚', '52枚', 'この回数だけ疑ったらラウンド終了。手札が最も少ない人の勝ち',
    '{name}：{rank} × {n}', '{name}：本当でした！', '{name}：うそでした！', '引き取る人：{name}（+{n}）',
    '場', '場のカード：{n}', 'ダウト：{n}/{max}', '第{n}ラウンド', 'その前',
    'カードを配る', 'ダウト！', '自分の手札をもう一度見る', '戻る', 'みんな信じる', '手札を隠す', '{rank} × {n} を出す', '待って！ダウトの声', 'もう1ラウンド', 'ここまでにする',
    '最初に言ったのはだれ？', 'だれが見ますか？', '{name}：これが最後のカードです。疑う人はいますか？',
    '1〜{n}枚選んでください。', '選んだ枚数：{n}。何と宣言しますか？', '今回宣言するカード：{rank}', 'あなたから始めます。カードを選んで、数字を宣言してください。',
    '{name}：手札がなくなりました。勝ち！', 'ラウンド終了。手札が最も少ない人：{names}', 'みんなで遊んでくれてありがとう。'
  ],
  ar: [
    'كذّاب', 'ضع أوراقًا مقلوبة وقل ما هي. صحيح أم لا؟ يحق للجميع أن يشكّوا.',
    'من يتخلص من كل أوراقه أولًا يفوز. توزَّع كل الأوراق. في دورك تضع من ورقة إلى أربع أوراق مقلوبة، ويخبر الجهاز الجميع بعدد الأوراق وقيمتها كما أعلنتها. يمكنك أن تخدع. وإلى أن توضع الأوراق التالية يحق للجميع أن يشكّوا: يكفي أن تقولها بصوت عالٍ ويضغط أحدكم «لا أصدّق!». عندها تُكشف الأوراق. إن كان الإعلان صحيحًا أخذ الكومة من شكّ، وإلا أخذها من وضعها.',
    'جُمعت الأوراق.',
    'قواعد البيت', 'ما الذي يُعلَن', 'في كل دور القيمة التالية', 'القيمة نفسها حتى يشكّ أحد', 'مجموعة الورق', '32 ورقة', '52 ورقة', 'تنتهي الجولة على الأكثر بعد هذا العدد من مرات الشك، ويفوز الأقل أوراقًا',
    '{name}: {n} × {rank}', '{name}: كان صحيحًا!', '{name}: كانت خدعة!', 'يأخذ الكومة: {name} (+{n})',
    'على الطاولة', 'الكومة: {n}', 'مرات الشك: {n} من {max}', 'الجولة {n}', 'قبل ذلك',
    'توزيع الأوراق', 'لا أصدّق!', 'رؤية أوراقي مرة أخرى', 'رجوع', 'كلنا نصدّق', 'إخفاء أوراقي', 'وضع {n} × {rank}', 'توقف! هناك من يشكّ', 'جولة أخرى', 'التوقف هنا',
    'من قالها أولًا؟', 'من يريد أن ينظر؟', '{name}: كانت هذه آخر الأوراق. هل يشكّ أحد؟',
    'اختر من ورقة إلى {n} أوراق.', 'المختار: {n}. ماذا تقول إنها؟', 'عليك أن تعلن: {rank}', 'أنت تبدأ. اختر أوراقًا وأعلن أي قيمة.',
    '{name}: انتهت الأوراق، فوز بالجولة!', 'انتهت الجولة. الأقل أوراقًا: {names}', 'شكرًا على اللعب معًا.'
  ],
  pt: [
    'Desconfio', 'Coloque cartas viradas para baixo e diga quais são. Verdade ou não? Qualquer um pode desconfiar.',
    'Quem ficar sem cartas primeiro vence. Todas as cartas são distribuídas. Na sua vez, coloque de uma a quatro cartas viradas para baixo; o aparelho diz à mesa quantas e de que valor você anunciou. Pode blefar. Até as próximas cartas serem colocadas, qualquer um pode desconfiar: basta falar, e alguém aperta “Desconfio!”. Então as cartas são viradas. Se era verdade, quem desconfiou leva o monte; se não, quem as colocou.',
    'As cartas estão guardadas.',
    'Regras da casa', 'O que se anuncia', 'A cada vez o valor seguinte', 'O mesmo valor até alguém desconfiar', 'Baralho', '32 cartas', '52 cartas', 'A rodada acaba no máximo depois deste número de desconfianças; aí vence quem tiver menos cartas',
    '{name}: {n} × {rank}', '{name}: era verdade!', '{name}: era blefe!', 'Leva o monte: {name} (+{n})',
    'Na mesa', 'Monte: {n}', 'Desconfianças: {n} de {max}', 'Rodada {n}', 'Antes disso',
    'Dar as cartas', 'Desconfio!', 'Ver minhas cartas de novo', 'Voltar', 'Todos acreditamos', 'Esconder minhas cartas', 'Colocar {n} × {rank}', 'Pare! Alguém desconfia', 'Mais uma rodada', 'Parar por aqui',
    'Quem falou primeiro?', 'Quem quer olhar?', '{name}: eram as últimas cartas. Alguém desconfia?',
    'Escolha de uma a {n} cartas.', 'Escolhidas: {n}. O que você diz que são?', 'Você tem que anunciar: {rank}', 'Você começa. Escolha cartas e anuncie um valor.',
    '{name}: sem cartas. Rodada vencida!', 'A rodada acabou. Menos cartas: {names}', 'Obrigado por jogarem juntos.'
  ],
  it: [
    'Dubito', 'Metti giù carte coperte e di’ che cosa sono. Vero o no? Chiunque può dubitare.',
    'Vince chi resta per primo senza carte. Si distribuiscono tutte le carte. Al tuo turno metti giù da una a quattro carte coperte; il dispositivo dice al tavolo quante ne dichiari e di che valore. Puoi bluffare. Finché non arrivano le carte successive, chiunque può dubitare: basta dirlo, e qualcuno preme «Dubito!». Allora si scoprono le carte. Se era vero, prende il mazzetto chi ha dubitato; se no, chi le ha messe giù.',
    'Le carte sono riposte.',
    'Regole della casa', 'Che cosa si dichiara', 'Ogni volta il valore successivo', 'Lo stesso valore finché qualcuno dubita', 'Mazzo', '32 carte', '52 carte', 'La mano finisce al più tardi dopo questi dubbi; allora vince chi ha meno carte',
    '{name}: {n} × {rank}', '{name}: era vero!', '{name}: era un bluff!', 'Prende il mazzetto: {name} (+{n})',
    'Sul tavolo', 'Mazzetto: {n}', 'Dubbi: {n} su {max}', 'Mano {n}', 'Prima',
    'Dai le carte', 'Dubito!', 'Rivedere le mie carte', 'Indietro', 'Ci crediamo tutti', 'Nascondi le mie carte', 'Metti giù {n} × {rank}', 'Ferma! Qualcuno dubita', 'Un’altra mano', 'Basta così',
    'Chi l’ha detto per primo?', 'Chi vuole guardare?', '{name}: erano le ultime carte. Qualcuno dubita?',
    'Scegli da una a {n} carte.', 'Scelte: {n}. Che cosa dichiari?', 'Devi dichiarare: {rank}', 'Cominci tu. Scegli le carte e dichiara un valore.',
    '{name}: carte finite. Mano vinta!', 'La mano è finita. Meno carte: {names}', 'Grazie per aver giocato insieme.'
  ],
  pl: [
    'Oszust', 'Kładź karty zakryte i mów, co to jest. Prawda czy nie? Każdy może sprawdzić.',
    'Wygrywa, kto pierwszy pozbędzie się kart. Rozdaje się wszystkie karty. W swojej kolejce kładziesz od jednej do czterech zakrytych kart; urządzenie mówi wszystkim, ile kart i jakiej wartości zapowiadasz. Możesz blefować. Dopóki nie leżą następne karty, każdy może nie uwierzyć: wystarczy powiedzieć to głośno, a ktoś naciska „Sprawdzam!”. Wtedy odkrywa się karty. Jeśli to była prawda, stos bierze ten, kto sprawdzał, a jeśli nie, ten, kto je położył.',
    'Karty schowane.',
    'Zasady domowe', 'Co się zapowiada', 'Za każdym razem kolejna wyższa wartość', 'Ta sama wartość, aż ktoś sprawdzi', 'Talia', '32 karty', '52 karty', 'Runda kończy się najpóźniej po tylu sprawdzeniach; wygrywa najmniej kart',
    '{name}: {n} × {rank}', '{name}: to była prawda!', '{name}: to był blef!', 'Bierze stos: {name} (+{n})',
    'Na stole', 'Stos: {n}', 'Sprawdzenia: {n} z {max}', 'Runda {n}', 'Wcześniej',
    'Rozdaj karty', 'Sprawdzam!', 'Zobacz jeszcze raz moje karty', 'Wróć', 'Wszyscy wierzymy', 'Zakryj moje karty', 'Połóż {n} × {rank}', 'Stop! Ktoś sprawdza', 'Jeszcze jedna runda', 'Kończymy',
    'Kto powiedział pierwszy?', 'Kto chce zobaczyć?', '{name}: to były ostatnie karty. Ktoś sprawdza?',
    'Wybierz karty, od jednej do {n}.', 'Wybrano: {n}. Co zapowiadasz?', 'Musisz zapowiedzieć: {rank}', 'Zaczynasz. Wybierz karty i zapowiedz dowolną wartość.',
    '{name}: nie ma już kart, runda wygrana!', 'Koniec rundy. Najmniej kart: {names}', 'Dzięki za wspólną grę.'
  ],
  tr: [
    'Blöf', 'Kartları kapalı koy ve ne olduklarını söyle. Doğru mu, değil mi? Herkes şüphelenebilir.',
    'Kartlarını ilk bitiren kazanır. Bütün kartlar dağıtılır. Sıran gelince bir ile dört arası kartı kapalı koyarsın; cihaz masaya hangi değerden kaç kart dediğini söyler. Blöf yapabilirsin. Sonraki kartlar konana kadar herkes şüphelenebilir: söylemek yeter, biri “İnanmıyorum!” düğmesine basar. O zaman kartlar açılır. Doğruysa yığını şüphelenen, değilse kartları koyan alır.',
    'Kartlar toplandı.',
    'Ev kuralları', 'Ne söylenecek?', 'Her seferinde bir üst değer', 'Biri şüphelenene kadar aynı değer', 'Deste', '32 kart', '52 kart', 'El en geç bu kadar şüpheden sonra biter; o zaman en az kartı olan kazanır',
    '{name}: {n} × {rank}', '{name}: doğruydu!', '{name}: blöftü!', 'Yığını alan: {name} (+{n})',
    'Masada', 'Yığın: {n}', 'Şüphe: {n} / {max}', '{n}. el', 'Ondan önce',
    'Kartları dağıt', 'İnanmıyorum!', 'Kartlarıma yeniden bak', 'Geri', 'Hepimiz inanıyoruz', 'Kartlarımı gizle', '{n} × {rank} koy', 'Dur! Şüphelenen var', 'Bir el daha', 'Burada bırak',
    'İlk kim söyledi?', 'Kim bakmak istiyor?', '{name}: bunlar son kartlardı. Şüphelenen var mı?',
    'Bir ile {n} arası kart seç.', 'Seçilen: {n}. Ne olduklarını söylüyorsun?', 'Söylemen gereken: {rank}', 'Sen başlıyorsun. Kart seç ve bir değer söyle.',
    '{name}: kartları bitti, eli kazandı!', 'El bitti. En az kart: {names}', 'Birlikte oynadığınız için teşekkürler.'
  ],
  uk: [
    'Вірю — не вірю', 'Кладіть карти сорочкою догори й кажіть, що це. Правда чи ні? Засумніватися може кожен.',
    'Виграє той, хто першим позбудеться карт. Роздають усю колоду. У свій хід покладіть від однієї до чотирьох карт сорочкою догори; пристрій скаже всім, скільки карт і якого значення ви заявили. Можна обманювати. Поки не лягли наступні карти, кожен може не повірити: просто скажіть уголос, і хтось натисне «Не вірю!». Тоді карти відкривають. Якщо це правда, усі карти забирає той, хто не повірив, а якщо ні, то той, хто їх поклав.',
    'Карти прибрано.',
    'Домашні правила', 'Що заявляти', 'Щоразу наступне значення', 'Те саме, поки хтось не засумнівається', 'Колода', '32 карти', '52 карти', 'Раунд закінчується щонайпізніше після стількох перевірок; перемагає той, у кого найменше карт',
    '{name}: {n} × {rank}', '{name}: це була правда!', '{name}: це був обман!', 'Карти забирає: {name} (+{n})',
    'На столі', 'Стос: {n}', 'Перевірки: {n} із {max}', 'Раунд {n}', 'Перед цим',
    'Роздати карти', 'Не вірю!', 'Ще раз глянути на свої карти', 'Назад', 'Усі віримо', 'Сховати мої карти', 'Покласти {n} × {rank}', 'Стоп! Хтось не вірить', 'Ще раунд', 'Закінчити',
    'Хто сказав першим?', 'Хто хоче подивитися?', '{name}: це були останні карти. Хтось не вірить?',
    'Виберіть карти, від однієї до {n}.', 'Вибрано: {n}. Що ви заявляєте?', 'Треба заявити: {rank}', 'Ви починаєте. Виберіть карти й заявіть значення.',
    '{name}: карт більше немає, раунд виграно!', 'Раунд закінчено. Найменше карт: {names}', 'Дякуємо, що грали разом.'
  ],
  hi: [
    'ब्लफ़', 'पत्ते उलटे रखें और बताएँ कि वे क्या हैं। सच या झूठ? कोई भी शक कर सकता है।',
    'जिसके पत्ते सबसे पहले ख़त्म हों, वह जीतता है। सारे पत्ते बाँटे जाते हैं। अपनी बारी पर एक से चार पत्ते उलटे रखें; डिवाइस सबको बताता है कि आपने कौन-से कितने पत्ते कहे। झूठ बोल सकते हैं। अगले पत्ते रखे जाने तक कोई भी शक कर सकता है: बस बोल दें, और कोई “मुझे यक़ीन नहीं!” दबा दे। तब पत्ते खोले जाते हैं। बात सच थी तो शक करने वाला पूरी ढेरी उठाता है, नहीं तो पत्ते रखने वाला।',
    'पत्ते समेट दिए गए।',
    'घर के नियम', 'क्या बोलना है', 'हर बारी अगला बड़ा पत्ता', 'शक होने तक वही पत्ता', 'ताश की गड्डी', '32 पत्ते', '52 पत्ते', 'ज़्यादा से ज़्यादा इतनी बार शक होने पर दौर ख़त्म; तब सबसे कम पत्तों वाला जीतता है',
    '{name}: {n} × {rank}', '{name}: बात सच थी!', '{name}: यह झूठ था!', 'ढेरी उठाने की बारी: {name} (+{n})',
    'मेज़ पर', 'ढेरी: {n}', 'शक: {max} में से {n}', 'दौर {n}', 'उससे पहले',
    'पत्ते बाँटें', 'मुझे यक़ीन नहीं!', 'अपने पत्ते फिर देखें', 'वापस', 'हम सब मानते हैं', 'मेरे पत्ते छिपाएँ', '{n} × {rank} रखें', 'रुकिए! किसी को शक है', 'एक और दौर', 'यहीं रुकें',
    'सबसे पहले किसने कहा?', 'कौन देखना चाहता है?', '{name}: ये आख़िरी पत्ते थे। किसी को शक है?',
    'एक से {n} तक पत्ते चुनें।', 'चुने हुए: {n}। आप इन्हें क्या कहते हैं?', 'आपको कहना है: {rank}', 'शुरुआत आप करें। पत्ते चुनें और कोई भी पत्ता बोलें।',
    '{name}: सारे पत्ते ख़त्म। दौर जीता!', 'दौर ख़त्म। सबसे कम पत्ते: {names}', 'साथ खेलने के लिए धन्यवाद।'
  ]
};

export const ROW_LENGTHS_OK = Object.values(ROWS).every((row) => row.length === KEYS.length);
export const messages: GameMessages = withPartyMessages(withCardMessages(Object.fromEntries(Object.entries(ROWS).map(([locale, row]) => [locale, Object.fromEntries(KEYS.map((k, i) => [k, row[i] ?? '']))]))));
