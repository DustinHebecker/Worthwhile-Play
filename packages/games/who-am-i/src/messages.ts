import type { GameMessages } from '@wp/game-core';
import { withPartyMessages } from '@wp/party/messages';
import { FRONT, FRONT_KEYS } from './front';

/** Texts in all 16 UI languages, one row per language in the order of `KEYS`. "Give the device to …" comes from @wp/party. */
const KEYS = [
  'title', 'tagline', 'rules', 'way', 'way.secret', 'way.guess', 'way.secret.how', 'way.guess.how',
  'kinds', 'kind.history', 'kind.tales', 'kind.animals', 'kind.jobs', 'kind.things', 'kinds.one', 'easy', 'start',
  'turn', 'others.give', 'others.note', 'others.open', 'others.head', 'hint', 'hint.none', 'swap', 'swapped',
  'play.secret', 'play.secret.how', 'play.guess', 'play.guess.how', 'people', 'found',
  'again', 'again.who', 'back', 'reveal', 'reveal.sure', 'reveal.yes', 'revealed', 'result.completed'
] as const;
type Row = readonly string[] & { readonly length: (typeof KEYS)['length'] };

const ROWS = {
  en: [
    'Who Am I?',
    'Everybody secretly becomes somebody. Ask questions and find out who: only yes or no counts as an answer.',
    'Type in who is playing, then hand the device round. Everybody gets a figure: a person from history, somebody from a tale, an animal, a job or a thing. In the usual way each of you sees only your own figure; the others ask you questions, and you answer only yes or no. In the other way everybody sees your figure but you, and you ask. After that you hardly need the device: it lies in the middle, reminds you if you forget, and uncovers everybody at the end.',
    'How do you want to play?', 'I know who I am', 'The others know who I am',
    'Everybody sees only their own figure. The others ask.', 'Everybody but you sees your figure. You ask.',
    'What can you be?', 'People of history', 'Figures from tales and books', 'Animals', 'Jobs', 'Things', 'One kind has to stay.', 'Only well-known ones, good for children', 'Start',
    '{n} of {m}', 'Everybody looks, except {name}', '{name} looks away. The device goes to the others.', '{name} is looking away', 'This is {name}', 'With a hint', 'You know this one without a hint.', 'Another figure', 'Swapped. Look again.',
    'Ask away!', 'One of you is asked, the others take turns asking. The answer is only yes or no.', 'Who am I?', 'Take turns asking about yourself: “Am I …?” The others answer only yes or no.', 'Tick who has been guessed', 'guessed',
    'Look again', 'Who wants to look again?', 'Back', 'Uncover everybody', 'Really uncover everybody? Then the round is over.', 'Yes, uncover', 'That is who you were', 'All figures are uncovered.'
  ],
  de: [
    'Wer bin ich?',
    'Jeder wird heimlich jemand. Findet durch Fragen heraus, wer: Als Antwort gibt es nur Ja oder Nein.',
    'Tragt ein, wer mitspielt, und gebt das Gerät herum. Jeder bekommt eine Figur: eine Person aus der Geschichte, jemanden aus einem Märchen, ein Tier, einen Beruf oder ein Ding. Normalerweise sieht jeder nur die eigene Figur; die anderen fragen, und geantwortet wird nur mit Ja oder Nein. In der anderen Spielart sehen alle deine Figur außer dir, und du fragst. Danach braucht ihr das Gerät kaum noch: Es liegt in der Mitte, hilft, wenn jemand etwas vergessen hat, und deckt am Ende alle auf.',
    'Wie wollt ihr spielen?', 'Ich weiß, wer ich bin', 'Die anderen wissen, wer ich bin',
    'Jeder sieht nur die eigene Figur. Die anderen fragen.', 'Alle außer dir sehen deine Figur. Du fragst.',
    'Was könnt ihr sein?', 'Personen der Geschichte', 'Figuren aus Märchen und Büchern', 'Tiere', 'Berufe', 'Dinge', 'Eine Art muss bleiben.', 'Nur bekannte, gut für Kinder', 'Los geht’s',
    '{n} von {m}', 'Alle schauen, nur {name} nicht', '{name} schaut weg. Das Gerät geht an die anderen.', '{name} schaut weg', 'Das ist {name}', 'Mit Hinweis', 'Das kennt ihr ohne Hinweis.', 'Andere Figur', 'Getauscht. Schau noch einmal.',
    'Fragt los!', 'Eine Person wird befragt, die anderen fragen reihum. Geantwortet wird nur mit Ja oder Nein.', 'Wer bin ich?', 'Fragt reihum nach euch selbst: „Bin ich …?“ Die anderen antworten nur mit Ja oder Nein.', 'Abhaken, wer erraten ist', 'erraten',
    'Noch einmal ansehen', 'Wer möchte noch einmal schauen?', 'Zurück', 'Alle aufdecken', 'Wirklich alle aufdecken? Dann ist die Runde vorbei.', 'Ja, aufdecken', 'Das wart ihr', 'Alle Figuren sind aufgedeckt.'
  ],
  nl: [
    'Wie ben ik?',
    'Iedereen wordt stiekem iemand. Kom er met vragen achter wie: het antwoord is alleen ja of nee.',
    'Vul in wie er meedoen en geef het apparaat door. Iedereen krijgt een figuur: iemand uit de geschiedenis, iemand uit een sprookje, een dier, een beroep of een ding. Normaal ziet ieder alleen het eigen figuur; de anderen stellen vragen en je antwoordt alleen met ja of nee. In de andere spelvorm ziet iedereen jouw figuur behalve jijzelf, en jij stelt de vragen. Daarna heb je het apparaat bijna niet meer nodig: het ligt in het midden, helpt als iemand iets vergeet en onthult aan het eind iedereen.',
    'Hoe willen jullie spelen?', 'Ik weet wie ik ben', 'De anderen weten wie ik ben',
    'Ieder ziet alleen het eigen figuur. De anderen vragen.', 'Iedereen behalve jij ziet jouw figuur. Jij vraagt.',
    'Wat kunnen jullie zijn?', 'Mensen uit de geschiedenis', 'Figuren uit sprookjes en boeken', 'Dieren', 'Beroepen', 'Dingen', 'Er moet één soort overblijven.', 'Alleen bekende, goed voor kinderen', 'Beginnen',
    '{n} van {m}', 'Iedereen kijkt, behalve {name}', '{name} kijkt weg. Het apparaat gaat naar de anderen.', '{name} kijkt weg', 'Dit is {name}', 'Met een hint', 'Dit ken je wel zonder hint.', 'Ander figuur', 'Gewisseld. Kijk nog een keer.',
    'Vraag maar!', 'Eén persoon wordt ondervraagd, de anderen vragen om de beurt. Het antwoord is alleen ja of nee.', 'Wie ben ik?', 'Vraag om de beurt naar jezelf: ‘Ben ik …?’ De anderen antwoorden alleen met ja of nee.', 'Vink af wie geraden is', 'geraden',
    'Nog eens kijken', 'Wie wil nog eens kijken?', 'Terug', 'Iedereen onthullen', 'Echt iedereen onthullen? Dan is de ronde voorbij.', 'Ja, onthullen', 'Dit waren jullie', 'Alle figuren zijn onthuld.'
  ],
  es: [
    '¿Quién soy?',
    'Cada persona es alguien en secreto. Descubrid quién con preguntas: solo se responde sí o no.',
    'Escribid quién juega y pasaos el dispositivo. Cada persona recibe un personaje: alguien de la historia o de un cuento, un animal, un oficio o una cosa. Lo normal es que cada cual vea solo el suyo; los demás preguntan y se responde solo sí o no. En la otra forma de jugar, todos ven tu personaje menos tú, y preguntas tú. Después casi no hace falta el dispositivo: queda en el centro, ayuda si alguien se olvida y al final descubre a todos.',
    '¿Cómo queréis jugar?', 'Yo sé quién soy', 'Los demás saben quién soy',
    'Cada cual ve solo su personaje. Los demás preguntan.', 'Todos menos tú ven tu personaje. Preguntas tú.',
    '¿Qué podéis ser?', 'Personas de la historia', 'Personajes de cuentos y libros', 'Animales', 'Oficios', 'Cosas', 'Tiene que quedar un tipo.', 'Solo conocidos, para jugar con niños', 'Empezar',
    '{n} de {m}', 'Miran todos menos {name}', '{name} mira a otro lado. El dispositivo pasa a los demás.', '{name} no está mirando', 'Personaje de {name}', 'Con una pista', 'Este se conoce sin pista.', 'Otro personaje', 'Cambiado. Mira otra vez.',
    '¡A preguntar!', 'Se pregunta a una persona y los demás preguntan por turnos. Solo se responde sí o no.', '¿Quién soy?', 'Preguntad por turnos sobre vosotros: «¿Soy…?». Los demás responden solo sí o no.', 'Marcad a quién se ha adivinado', 'adivinado',
    'Mirar otra vez', '¿Quién quiere mirar otra vez?', 'Volver', 'Descubrir a todos', '¿Descubrir a todos de verdad? La ronda termina.', 'Sí, descubrir', 'Esto erais', 'Todos los personajes están descubiertos.'
  ],
  fr: [
    'Qui suis-je ?',
    'Chacun devient quelqu’un en secret. Trouvez qui en posant des questions : on ne répond que par oui ou non.',
    'Inscrivez qui joue, puis faites passer l’appareil. Chacun reçoit un personnage : une figure de l’histoire ou d’un conte, un animal, un métier ou un objet. D’habitude, chacun ne voit que le sien ; les autres posent des questions et on répond seulement par oui ou non. Dans l’autre façon de jouer, tout le monde voit votre personnage sauf vous, et c’est vous qui posez les questions. Ensuite, l’appareil ne sert presque plus : il reste au milieu, aide en cas d’oubli et dévoile tout le monde à la fin.',
    'Comment voulez-vous jouer ?', 'Je sais qui je suis', 'Les autres savent qui je suis',
    'Chacun ne voit que son personnage. Les autres posent les questions.', 'Tous voient votre personnage sauf vous. Vous posez les questions.',
    'Que pouvez-vous être ?', 'Figures de l’histoire', 'Personnages de contes et de livres', 'Animaux', 'Métiers', 'Objets', 'Il faut garder au moins une catégorie.', 'Seulement les plus connus, bien pour les enfants', 'Commencer',
    '{n} sur {m}', 'Tout le monde regarde, sauf {name}', '{name} regarde ailleurs. L’appareil va aux autres.', '{name} ne regarde pas', 'Personnage de {name}', 'Avec un indice', 'Pas besoin d’indice ici.', 'Autre personnage', 'Changé. Regardez encore une fois.',
    'Posez vos questions !', 'Une personne est interrogée, les autres posent une question à tour de rôle. On répond seulement par oui ou non.', 'Qui suis-je ?', 'À tour de rôle, demandez : « Est-ce que je suis… ? » Les autres répondent seulement par oui ou non.', 'Cochez les personnages devinés', 'deviné',
    'Regarder encore', 'Qui veut regarder encore une fois ?', 'Retour', 'Tout dévoiler', 'Vraiment tout dévoiler ? La manche sera finie.', 'Oui, dévoiler', 'Voilà qui vous étiez', 'Tous les personnages sont dévoilés.'
  ],
  ru: [
    'Кто я?',
    'Каждый тайно становится кем-то. Узнайте кем, задавая вопросы: отвечать можно только «да» или «нет».',
    'Впишите, кто играет, и передавайте устройство по кругу. Каждый получает персонажа: человека из истории, героя сказки, животное, профессию или предмет. Обычно каждый видит только своего; остальные задают вопросы, а отвечать можно только «да» или «нет». В другом варианте вашего персонажа видят все, кроме вас, и спрашиваете вы. Дальше устройство почти не нужно: оно лежит посередине, напоминает, если кто-то забыл, и в конце раскрывает всех.',
    'Как будете играть?', 'Я знаю, кто я', 'Остальные знают, кто я',
    'Каждый видит только своего персонажа. Остальные спрашивают.', 'Вашего персонажа видят все, кроме вас. Спрашиваете вы.',
    'Кем можно стать?', 'Люди из истории', 'Герои сказок и книг', 'Животные', 'Профессии', 'Предметы', 'Один вид должен остаться.', 'Только известные, подходит для детей', 'Начать',
    '{n} из {m}', 'Смотрят все, кроме одного. Не смотрит: {name}', 'Не смотрит: {name}. Устройство идёт к остальным.', 'Не смотрит: {name}', 'Персонаж: {name}', 'С подсказкой', 'Здесь подсказка не нужна.', 'Другой персонаж', 'Заменено. Посмотрите ещё раз.',
    'Спрашивайте!', 'Одному задают вопросы, остальные спрашивают по очереди. Ответ только «да» или «нет».', 'Кто я?', 'По очереди спрашивайте о себе: «Я …?» Остальные отвечают только «да» или «нет».', 'Отмечайте, кого угадали', 'угадано',
    'Посмотреть ещё раз', 'Кто хочет посмотреть ещё раз?', 'Назад', 'Раскрыть всех', 'Точно раскрыть всех? Раунд на этом закончится.', 'Да, раскрыть', 'Вот кем вы были', 'Все персонажи раскрыты.'
  ],
  'zh-Hans': [
    '我是谁？',
    '每个人都悄悄变成另一个人物。通过提问猜出是谁，回答只能说“是”或“不是”。',
    '先填写谁来玩，再把设备依次传下去。每个人会得到一个身份：历史人物、故事人物、动物、职业或物品。通常每个人只看自己的身份，由别人提问，只能回答“是”或“不是”。另一种玩法是除了你，大家都能看到你的身份，由你来提问。之后几乎用不到设备：它放在中间，忘了可以再看，最后揭晓所有身份。',
    '想怎么玩？', '我知道自己是谁', '别人知道我是谁',
    '每个人只看自己的身份，由别人提问。', '除了你，大家都看到你的身份，由你提问。',
    '可以变成什么？', '历史人物', '童话和书中的人物', '动物', '职业', '物品', '至少要保留一类。', '只用大家熟悉的，适合孩子', '开始',
    '第{n}位，共{m}位', '除了{name}，大家都来看', '{name}请转过头，把设备交给其他人。', '{name}没有在看', '{name}的身份', '显示提示', '这个不用提示。', '换一个', '已更换，请再看一次。',
    '开始提问！', '大家轮流向一个人提问，回答只能是“是”或“不是”。', '我是谁？', '轮流问自己的身份：“我是……吗？”别人只回答“是”或“不是”。', '猜出来的请打勾', '已猜出',
    '再看一次', '谁想再看一次？', '返回', '全部揭晓', '真的要全部揭晓吗？这一轮就结束了。', '是的，揭晓', '原来你们是', '所有身份都已揭晓。'
  ],
  ko: [
    '나는 누구일까?',
    '모두가 몰래 누군가가 돼요. 질문해서 누구인지 알아내세요. 대답은 예 또는 아니요로만 해요.',
    '누가 하는지 적고 기기를 차례로 돌리세요. 저마다 역사 속 인물, 이야기 속 인물, 동물, 직업, 물건 가운데 하나를 받아요. 보통은 자기 것만 보고, 다른 사람들이 질문하면 예 또는 아니요로만 대답해요. 다른 방법에서는 나만 빼고 모두가 내 것을 보고, 내가 질문해요. 그다음에는 기기가 거의 필요 없어요. 가운데 두면 잊었을 때 다시 보여 주고 마지막에 모두 공개해요.',
    '어떻게 할까요?', '나는 내가 누구인지 알아요', '다른 사람들이 내가 누구인지 알아요',
    '저마다 자기 것만 봐요. 다른 사람들이 질문해요.', '나만 빼고 모두가 봐요. 내가 질문해요.',
    '무엇이 될 수 있나요?', '역사 속 인물', '옛이야기와 책 속 인물', '동물', '직업', '물건', '한 가지는 남겨야 해요.', '잘 알려진 것만, 어린이와 하기 좋아요', '시작',
    '{m}명 중 {n}번째', '한 명만 빼고 모두 보세요. 보지 않는 사람: {name}', '보지 않는 사람: {name}. 기기는 다른 사람들에게 주세요.', '안 보고 있어요: {name}', '{name}의 정체', '힌트도 보기', '이건 힌트가 필요 없어요.', '다른 걸로 바꾸기', '바꿨어요. 다시 한 번 보세요.',
    '질문하세요!', '한 사람에게 나머지가 돌아가며 질문해요. 대답은 예 또는 아니요로만 해요.', '나는 누구일까?', '돌아가며 자기에 대해 물어보세요. “나는 …인가요?” 다른 사람들은 예 또는 아니요로만 대답해요.', '맞힌 사람을 표시하세요', '맞혔어요',
    '다시 보기', '누가 다시 볼까요?', '뒤로', '모두 공개', '정말 모두 공개할까요? 그러면 이번 판이 끝나요.', '네, 공개해요', '여러분의 정체', '모두 공개했어요.'
  ],
  ja: [
    '私はだれ？',
    'みんながこっそりだれかになります。質問して当てましょう。答えは「はい」か「いいえ」だけ。',
    '遊ぶ人の名前を入れて、端末を順番に回します。一人ひとりに、歴史の人物、お話の登場人物、動物、仕事、物のどれかが配られます。ふつうは自分の分だけを見て、ほかの人の質問に「はい」か「いいえ」だけで答えます。もう一つの遊び方では、自分以外のみんなが見て、自分が質問します。あとは端末はほとんどいりません。まん中に置いておけば、忘れたときに見直せて、最後に全員の正体を見せます。',
    'どうやって遊びますか？', '自分は正体を知っている', 'ほかの人が正体を知っている',
    '自分の正体だけを見ます。ほかの人が質問します。', 'あなた以外のみんなが正体を見ます。あなたが質問します。',
    '何になりますか？', '歴史の人物', '昔話や本の登場人物', '動物', '仕事', '物', '一つは残してください。', 'よく知られたものだけ（子ども向き）', 'はじめる',
    '{m}人中{n}人目', '{name}さん以外の全員が見ます', '{name}さんは目をそらし、端末をほかの人に渡してください。', '{name}さんは見ていません', '{name}さんの正体', 'ヒントも見る', 'これはヒントなしでわかります。', '別のものにする', '変えました。もう一度見てください。',
    '質問しよう！', '一人に、ほかの人が順番に質問します。答えは「はい」か「いいえ」だけ。', '私はだれ？', '順番に「私は…ですか？」と質問します。ほかの人は「はい」か「いいえ」だけで答えます。', '当てられた人に印をつける', '正解',
    'もう一度見る', 'だれがもう一度見ますか？', '戻る', '全員の正体を見る', '本当に全員の正体を見せますか？ この回は終わりになります。', 'はい、見せる', 'みんなの正体', '全員の正体がわかりました。'
  ],
  ar: [
    'من أنا؟',
    'يصبح كل واحد شخصية سرّية. اكتشفوها بالأسئلة: الجواب «نعم» أو «لا» فقط.',
    'اكتبوا أسماء اللاعبين ثم مرّروا الجهاز. يحصل كل واحد على شخصية: من التاريخ أو من حكاية، أو حيوان أو مهنة أو شيء. في الطريقة المعتادة يرى كل واحد شخصيته فقط، ويسأل الآخرون، والجواب «نعم» أو «لا» فقط. وفي الطريقة الأخرى يرى الجميع شخصيتك إلا أنت، وأنت من يسأل. بعد ذلك لا تكادون تحتاجون إلى الجهاز: يبقى في الوسط، ويذكّر من نسي، ويكشف الجميع في النهاية.',
    'كيف تريدون اللعب؟', 'أنا أعرف من أنا', 'الآخرون يعرفون من أنا',
    'كل واحد يرى شخصيته فقط، والآخرون يسألون.', 'الجميع يرون شخصيتك إلا أنت، وأنت من يسأل.',
    'ماذا يمكن أن تكونوا؟', 'شخصيات من التاريخ', 'شخصيات من الحكايات والكتب', 'حيوانات', 'مهن', 'أشياء', 'يجب أن يبقى نوع واحد.', 'المشهورة فقط، مناسبة للأطفال', 'ابدأ',
    '{n} من {m}', 'الجميع ينظرون ما عدا {name}', 'لا ينظر الآن: {name}. الجهاز مع الآخرين.', 'لا ينظر الآن: {name}', 'شخصية {name}', 'مع تلميح', 'هذه معروفة بلا تلميح.', 'شخصية أخرى', 'تم التبديل. انظر مرة أخرى.',
    'ابدؤوا الأسئلة!', 'تُطرح الأسئلة على شخص واحد، ويسأل الآخرون بالدور. الجواب «نعم» أو «لا» فقط.', 'من أنا؟', 'اسألوا عن أنفسكم بالدور: «هل أنا …؟» ويجيب الآخرون بـ«نعم» أو «لا» فقط.', 'ضعوا علامة على من عُرفت شخصيته', 'عُرفت',
    'النظر مرة أخرى', 'من يريد أن ينظر مرة أخرى؟', 'رجوع', 'اكشف الجميع', 'هل تريدون حقًا كشف الجميع؟ ستنتهي الجولة.', 'نعم، اكشف', 'هكذا كنتم', 'كُشفت كل الشخصيات.'
  ],
  pt: [
    'Quem sou eu?',
    'Cada pessoa vira alguém em segredo. Descubram quem com perguntas: só vale responder sim ou não.',
    'Escrevam quem vai jogar e passem o aparelho. Cada pessoa recebe um personagem: alguém da história ou de um conto, um animal, uma profissão ou uma coisa. No modo normal, cada um vê só o seu; os outros perguntam, e só se responde sim ou não. No outro modo, todos veem o seu personagem menos você, e quem pergunta é você. Depois disso quase não se usa o aparelho: ele fica no meio, ajuda quem esqueceu e revela todos no fim.',
    'Como querem jogar?', 'Eu sei quem sou', 'Os outros sabem quem eu sou',
    'Cada um vê só o seu personagem. Os outros perguntam.', 'Todos menos você veem o seu personagem. Você pergunta.',
    'O que vocês podem ser?', 'Pessoas da história', 'Personagens de contos e livros', 'Animais', 'Profissões', 'Coisas', 'Um tipo precisa ficar.', 'Só os bem conhecidos, bom para crianças', 'Começar',
    '{n} de {m}', 'Todos olham, menos {name}', '{name} olha para o lado. O aparelho vai para os outros.', '{name} não está olhando', 'Personagem de {name}', 'Com uma dica', 'Este se conhece sem dica.', 'Outro personagem', 'Trocado. Olhe de novo.',
    'Podem perguntar!', 'Uma pessoa responde, os outros perguntam um de cada vez. A resposta é só sim ou não.', 'Quem sou eu?', 'Perguntem um de cada vez sobre si: “Eu sou…?” Os outros respondem só sim ou não.', 'Marquem quem já foi adivinhado', 'adivinhado',
    'Olhar de novo', 'Quem quer olhar de novo?', 'Voltar', 'Revelar todos', 'Revelar todos mesmo? A rodada acaba.', 'Sim, revelar', 'Vocês eram', 'Todos os personagens foram revelados.'
  ],
  it: [
    'Chi sono?',
    'Ognuno diventa qualcuno in segreto. Scoprite chi con le domande: si risponde solo sì o no.',
    'Scrivete chi gioca e passatevi il dispositivo. Ognuno riceve un personaggio: qualcuno della storia o di una fiaba, un animale, un mestiere o una cosa. Di solito ognuno vede solo il proprio; gli altri fanno domande e si risponde solo sì o no. Nell’altro modo tutti vedono il tuo personaggio tranne te, e le domande le fai tu. Dopo il dispositivo non serve quasi più: resta al centro, aiuta chi ha dimenticato e alla fine scopre tutti.',
    'Come volete giocare?', 'Io so chi sono', 'Gli altri sanno chi sono',
    'Ognuno vede solo il proprio personaggio. Gli altri chiedono.', 'Tutti tranne te vedono il tuo personaggio. Chiedi tu.',
    'Che cosa potete essere?', 'Persone della storia', 'Personaggi di fiabe e libri', 'Animali', 'Mestieri', 'Cose', 'Deve restare almeno un tipo.', 'Solo quelli molto noti, adatti ai bambini', 'Inizia',
    '{n} di {m}', 'Guardano tutti tranne {name}', '{name} guarda altrove. Il dispositivo passa agli altri.', '{name} non sta guardando', 'Personaggio di {name}', 'Con un indizio', 'Questo si conosce senza indizio.', 'Altro personaggio', 'Cambiato. Guarda di nuovo.',
    'Fate domande!', 'Una persona risponde, gli altri chiedono a turno. Si risponde solo sì o no.', 'Chi sono?', 'A turno chiedete di voi: «Sono…?». Gli altri rispondono solo sì o no.', 'Segnate chi è stato indovinato', 'indovinato',
    'Guarda di nuovo', 'Chi vuole guardare di nuovo?', 'Indietro', 'Scopri tutti', 'Scoprire davvero tutti? Il giro finisce.', 'Sì, scopri', 'Ecco chi eravate', 'Tutti i personaggi sono scoperti.'
  ],
  pl: [
    'Kim jestem?',
    'Każdy potajemnie staje się kimś innym. Odgadnijcie kim, zadając pytania: odpowiedź to tylko „tak” lub „nie”.',
    'Wpiszcie, kto gra, i podawajcie sobie urządzenie. Każdy dostaje postać: kogoś z historii, kogoś z bajki, zwierzę, zawód albo rzecz. Zwykle każdy widzi tylko swoją; pozostali pytają, a odpowiada się tylko „tak” lub „nie”. W drugiej odmianie twoją postać widzą wszyscy oprócz ciebie i to ty pytasz. Potem urządzenie prawie nie jest potrzebne: leży na środku, przypomina, gdy ktoś zapomni, a na koniec odkrywa wszystkich.',
    'Jak chcecie grać?', 'Ja wiem, kim jestem', 'Inni wiedzą, kim jestem',
    'Każdy widzi tylko swoją postać. Pozostali pytają.', 'Wszyscy oprócz ciebie widzą twoją postać. Ty pytasz.',
    'Kim lub czym możecie być?', 'Postacie z historii', 'Postacie z bajek i książek', 'Zwierzęta', 'Zawody', 'Rzeczy', 'Jeden rodzaj musi zostać.', 'Tylko dobrze znane, dla dzieci', 'Zaczynamy',
    '{n} z {m}', 'Patrzą wszyscy oprócz jednej osoby: {name}', 'Teraz nie patrzy: {name}. Urządzenie trafia do pozostałych.', 'Nie patrzy: {name}', 'Postać: {name}', 'Z podpowiedzią', 'Tu podpowiedź jest zbędna.', 'Inna postać', 'Zamienione. Spójrz jeszcze raz.',
    'Pytajcie!', 'Jedna osoba odpowiada, pozostali pytają po kolei. Odpowiedź to tylko „tak” lub „nie”.', 'Kim jestem?', 'Pytajcie po kolei o siebie: „Czy jestem…?” Pozostali odpowiadają tylko „tak” lub „nie”.', 'Zaznaczcie odgadnięte osoby', 'odgadnięte',
    'Spójrz jeszcze raz', 'Kto chce spojrzeć jeszcze raz?', 'Wstecz', 'Odkryj wszystkich', 'Na pewno odkryć wszystkich? Runda się skończy.', 'Tak, odkryj', 'Oto kim byliście', 'Wszystkie postacie są odkryte.'
  ],
  tr: [
    'Ben Kimim?',
    'Herkes gizlice başka biri olur. Sorularla kim olduğunu bulun: yanıt yalnızca evet ya da hayır.',
    'Kimlerin oynadığını yazın ve cihazı sırayla verin. Herkese biri ya da bir şey düşer: tarihten ya da masaldan biri, bir hayvan, bir meslek ya da bir eşya. Genelde herkes yalnızca kendininkini görür; diğerleri sorar, yanıt yalnızca evet ya da hayırdır. Diğer oynayışta seninkini senden başka herkes görür ve soruları sen sorarsın. Sonrasında cihaza neredeyse gerek kalmaz: ortada durur, unutana hatırlatır ve sonunda herkesi açar.',
    'Nasıl oynamak istersiniz?', 'Kim olduğumu ben biliyorum', 'Kim olduğumu diğerleri biliyor',
    'Herkes yalnızca kendininkini görür. Diğerleri sorar.', 'Seninkini senden başka herkes görür. Sen sorarsın.',
    'Neler olabilirsiniz?', 'Tarihten kişiler', 'Masal ve kitap kahramanları', 'Hayvanlar', 'Meslekler', 'Eşyalar', 'En az bir tür kalmalı.', 'Yalnızca çok bilinenler, çocuklara uygun', 'Başla',
    '{n} / {m}', 'Bir kişi dışında herkes baksın. Bakmayacak kişi: {name}', 'Bakmayan: {name}. Cihaz diğerlerine geçsin.', '{name} bakmıyor', 'Kim olduğu: {name}', 'İpucuyla', 'Bunun için ipucu gerekmez.', 'Başka biri olsun', 'Değişti. Bir kez daha bak.',
    'Sorun bakalım!', 'Bir kişiye diğerleri sırayla sorar. Yanıt yalnızca evet ya da hayır.', 'Ben kimim?', 'Sırayla kendinizi sorun: “Ben … miyim?” Diğerleri yalnızca evet ya da hayır der.', 'Bilinenleri işaretleyin', 'bilindi',
    'Yeniden bak', 'Kim yeniden bakmak istiyor?', 'Geri', 'Herkesi aç', 'Gerçekten herkes açılsın mı? Tur biter.', 'Evet, aç', 'İşte siz bunlardınız', 'Herkesin kim olduğu açıldı.'
  ],
  uk: [
    'Хто я?',
    'Кожен потайки стає кимось. Дізнайтеся ким, ставлячи запитання: відповідати можна лише «так» або «ні».',
    'Впишіть, хто грає, і передавайте пристрій по колу. Кожен отримує персонажа: людину з історії, героя казки, тварину, професію або річ. Зазвичай кожен бачить лише свого; решта ставить запитання, а відповідати можна тільки «так» або «ні». В іншому варіанті вашого персонажа бачать усі, крім вас, і запитуєте ви. Далі пристрій майже не потрібен: він лежить посередині, нагадує, якщо хтось забув, і наприкінці розкриває всіх.',
    'Як гратимете?', 'Я знаю, хто я', 'Решта знає, хто я',
    'Кожен бачить лише свого персонажа. Решта запитує.', 'Вашого персонажа бачать усі, крім вас. Запитуєте ви.',
    'Ким можна стати?', 'Люди з історії', 'Герої казок і книжок', 'Тварини', 'Професії', 'Речі', 'Один вид має залишитися.', 'Лише добре відомі, підходить для дітей', 'Почати',
    '{n} з {m}', 'Дивляться всі, крім одного. Не дивиться: {name}', 'Не дивиться: {name}. Пристрій іде до решти.', 'Не дивиться: {name}', 'Персонаж: {name}', 'З підказкою', 'Тут підказка не потрібна.', 'Інший персонаж', 'Замінено. Подивіться ще раз.',
    'Запитуйте!', 'Одному ставлять запитання, решта запитує по черзі. Відповідь лише «так» або «ні».', 'Хто я?', 'По черзі запитуйте про себе: «Я …?» Решта відповідає лише «так» або «ні».', 'Позначайте, кого відгадали', 'відгадано',
    'Подивитися ще раз', 'Хто хоче подивитися ще раз?', 'Назад', 'Розкрити всіх', 'Справді розкрити всіх? Раунд на цьому закінчиться.', 'Так, розкрити', 'Ось ким ви були', 'Усіх персонажів розкрито.'
  ],
  hi: [
    'मैं कौन हूँ?',
    'हर कोई चुपके से कोई और बन जाता है। सवाल पूछकर पता करें कौन: जवाब सिर्फ़ हाँ या नहीं।',
    'लिखें कि कौन-कौन खेल रहा है, फिर डिवाइस बारी-बारी से दें। हर किसी को एक पहचान मिलती है: इतिहास का कोई व्यक्ति, कहानी का पात्र, जानवर, पेशा या चीज़। आम तौर पर हर कोई सिर्फ़ अपनी पहचान देखता है; बाकी लोग सवाल पूछते हैं और जवाब सिर्फ़ हाँ या नहीं होता है। दूसरे तरीके में आपकी पहचान आपके सिवा सब देखते हैं और सवाल आप पूछते हैं। इसके बाद डिवाइस की लगभग ज़रूरत नहीं: वह बीच में रहता है, भूलने पर याद दिलाता है और अंत में सबकी पहचान खोलता है।',
    'कैसे खेलना है?', 'मुझे पता है मैं कौन हूँ', 'दूसरों को पता है मैं कौन हूँ',
    'हर कोई सिर्फ़ अपनी पहचान देखता है। बाकी लोग पूछते हैं।', 'आपके सिवा सब आपकी पहचान देखते हैं। आप पूछते हैं।',
    'आप क्या बन सकते हैं?', 'इतिहास के लोग', 'कहानियों और किताबों के पात्र', 'जानवर', 'पेशे', 'चीज़ें', 'एक प्रकार रखना ज़रूरी है।', 'सिर्फ़ जाने-माने, बच्चों के लिए अच्छे', 'शुरू करें',
    '{m} में से {n}', '{name} के सिवा सब देखें', '{name} दूसरी ओर देखें। डिवाइस बाकी लोगों को दें।', '{name} नहीं देख रहे', '{name} की पहचान', 'संकेत के साथ', 'इसके लिए संकेत की ज़रूरत नहीं।', 'दूसरी पहचान', 'बदल दी गई। फिर से देखें।',
    'सवाल पूछें!', 'एक व्यक्ति से बाकी सब बारी-बारी से पूछते हैं। जवाब सिर्फ़ हाँ या नहीं।', 'मैं कौन हूँ?', 'बारी-बारी से अपने बारे में पूछें: “क्या मैं … हूँ?” बाकी लोग सिर्फ़ हाँ या नहीं कहें।', 'जिसकी पहचान पता चल गई, उस पर निशान लगाएँ', 'पता चल गया',
    'फिर से देखें', 'कौन फिर से देखना चाहता है?', 'वापस', 'सबकी पहचान खोलें', 'सच में सबकी पहचान खोलें? फिर यह दौर ख़त्म हो जाएगा।', 'हाँ, खोलें', 'आप सब ये थे', 'सबकी पहचान खुल गई।'
  ]
} satisfies Record<string, Row>;

export const messages: GameMessages = withPartyMessages(Object.fromEntries(Object.entries(ROWS).map(([locale, row]) => {
  const own = Object.fromEntries(KEYS.map((k, i) => [k, row[i] as string]));
  const front = Object.fromEntries(FRONT_KEYS.map((k, i) => [k, (FRONT[locale] as readonly string[])[i] as string]));
  // Chinese and Japanese put no space between sentences.
  return [locale, { ...own, ...front, rules: `${own.rules}${locale === 'ja' || locale === 'zh-Hans' ? '' : ' '}${front['rules.front']}` }];
})));
