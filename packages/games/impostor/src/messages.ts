import type { GameMessages } from '@wp/game-core';
import { withPartyMessages } from '@wp/party/messages';
import { TOPICS } from './rules';

/**
 * Texts in all 16 UI languages, one row per language in the order of `KEYS`. Whoever has no word is described by what they
 * do ("only pretends"), never by a noun: most languages would have to give that person a gender.
 */
const KEYS = [
  'title', 'tagline', 'rules', 'way', 'way.word', 'way.pair', 'way.word.how', 'way.pair.how', 'topicHint', 'two', 'start',
  'turn', 'see.word', 'see.none', 'see.pretend', 'see.topic', 'see.your', 'see.close',
  'play', 'play.how', 'play.first', 'play.word1', 'play.word2', 'play.pair1', 'play.pair2',
  'hand', 'device', 'hand.sure', 'yes', 'again', 'again.who', 'back',
  'suspect', 'suspect.first', 'unmask', 'unmask.how', 'unmask.go', 'word', 'words', 'votes', 'odd.word', 'odd.pair', 'result.completed'
] as const;
type Row = readonly string[] & { readonly length: (typeof KEYS)['length'] };

const ROWS = {
  en: [
    'Who’s Just Pretending?', 'Everybody knows the secret word, except one of you, who only pretends. Say one thing each and find out who it is.',
    'Type in who is playing, then hand the device round. All of you see the same secret word, only one person does not and has to pretend. Then the device lies in the middle: take turns saying one word or a short sentence about the secret word, clear enough to show that you know it, vague enough not to give it away. Then point at somebody together, or vote secretly on the device. Whoever pretended may still guess the word. In the other way one person has a different word that is close, and nobody knows who.',
    'How do you want to play?', 'One of you has no word', 'One of you has a different word', 'That person knows it and pretends.', 'The two words are close, and nobody is told who has the odd one.',
    'Whoever pretends is told the topic', 'Two people at once (from {n} players)', 'Start',
    '{n} of {m}', 'The secret word', 'You have no word', 'Just pretend!', 'Topic: {topic}', 'Your word', 'Somebody’s word is different',
    'One word each!', 'Take turns: one word or a short sentence about your word. Not too clear, not too vague.', '{name} begins.', 'One of you is only pretending.', 'Two of you are only pretending.', 'One of you has a different word.', 'Two of you have a different word.',
    'We have pointed at somebody', 'Vote secretly', 'On three, everybody points at one person. Have you all done that?', 'Yes, uncover', 'Look again', 'Who wants to look again?', 'Back',
    'Who do you think it is?', 'Choose somebody first.', 'Only pretending: {names}', 'You may still guess the word out loud. Uncover it after that.', 'Uncover the word', 'The secret word was', 'The two words were', 'Votes: {n}', 'only pretended', 'had the other word', 'Everything is uncovered.'
  ],
  de: [
    'Wer tut nur so?', 'Alle kennen das geheime Wort, nur einer nicht und tut so. Jeder sagt etwas dazu: Findet heraus, wer es ist.',
    'Tragt ein, wer mitspielt, und gebt das Gerät herum. Alle sehen dasselbe geheime Wort, nur eine Person nicht: Sie muss so tun, als ob. Dann liegt das Gerät in der Mitte. Sagt reihum ein Wort oder einen kurzen Satz zum geheimen Wort: deutlich genug, dass man euch glaubt, und nicht so deutlich, dass ihr es verratet. Danach zeigt ihr gemeinsam auf jemanden oder stimmt geheim am Gerät ab. Wer nur so getan hat, darf das Wort noch raten. In der anderen Spielart hat eine Person ein anderes, ähnliches Wort, und niemand weiß, wer.',
    'Wie wollt ihr spielen?', 'Eine Person hat kein Wort', 'Eine Person hat ein anderes Wort', 'Sie weiß es und tut so, als ob.', 'Die beiden Wörter sind sich ähnlich, und niemand erfährt, wer das andere hat.',
    'Wer nur so tut, erfährt das Thema', 'Zwei Personen auf einmal (ab {n} Leuten)', 'Los geht’s',
    '{n} von {m}', 'Das geheime Wort', 'Du hast kein Wort', 'Tu nur so!', 'Thema: {topic}', 'Dein Wort', 'Jemand hat ein anderes Wort',
    'Jeder ein Wort!', 'Sagt reihum ein Wort oder einen kurzen Satz zu eurem Wort. Nicht zu deutlich, nicht zu ungenau.', '{name} fängt an.', 'Eine Person tut nur so.', 'Zwei Personen tun nur so.', 'Eine Person hat ein anderes Wort.', 'Zwei Personen haben ein anderes Wort.',
    'Wir haben auf jemanden gezeigt', 'Geheim abstimmen', 'Auf drei zeigen alle auf eine Person. Habt ihr das getan?', 'Ja, aufdecken', 'Noch einmal ansehen', 'Wer möchte noch einmal schauen?', 'Zurück',
    'Wer ist es, was meinst du?', 'Wähle erst jemanden aus.', 'Nur so getan: {names}', 'Ihr dürft das Wort noch laut raten. Deckt es erst danach auf.', 'Wort aufdecken', 'Das geheime Wort war', 'Die beiden Wörter waren', 'Stimmen: {n}', 'hat nur so getan', 'hatte das andere Wort', 'Alles ist aufgedeckt.'
  ],
  nl: [
    'Wie doet maar alsof?', 'Iedereen kent het geheime woord, behalve één van jullie, die maar doet alsof. Zeg allemaal iets en ontdek wie het is.',
    'Vul in wie er meedoen en geef het apparaat door. Iedereen ziet hetzelfde geheime woord, alleen één persoon niet: die moet doen alsof. Daarna ligt het apparaat in het midden. Zeg om de beurt één woord of een korte zin over het geheime woord: duidelijk genoeg om geloofd te worden, niet zo duidelijk dat je het verraadt. Wijs daarna samen iemand aan of stem geheim op het apparaat. Wie maar deed alsof, mag het woord nog raden. In de andere spelvorm heeft één persoon een ander woord dat erop lijkt, en niemand weet wie.',
    'Hoe willen jullie spelen?', 'Eén van jullie heeft geen woord', 'Eén van jullie heeft een ander woord', 'Die persoon weet het en doet alsof.', 'De twee woorden lijken op elkaar en niemand hoort wie het andere heeft.',
    'Wie doet alsof, krijgt het thema te zien', 'Twee personen tegelijk (vanaf {n} spelers)', 'Beginnen',
    '{n} van {m}', 'Het geheime woord', 'Je hebt geen woord', 'Doe maar alsof!', 'Thema: {topic}', 'Jouw woord', 'Iemand heeft een ander woord',
    'Allemaal één woord!', 'Zeg om de beurt één woord of een korte zin over je woord. Niet te duidelijk, niet te vaag.', '{name} begint.', 'Eén van jullie doet maar alsof.', 'Twee van jullie doen maar alsof.', 'Eén van jullie heeft een ander woord.', 'Twee van jullie hebben een ander woord.',
    'We hebben iemand aangewezen', 'Geheim stemmen', 'Op drie wijst iedereen iemand aan. Hebben jullie dat gedaan?', 'Ja, onthullen', 'Nog eens kijken', 'Wie wil nog eens kijken?', 'Terug',
    'Wie is het, denk je?', 'Kies eerst iemand.', 'Deed maar alsof: {names}', 'Het woord mag nog hardop geraden worden. Onthul het pas daarna.', 'Woord onthullen', 'Het geheime woord was', 'De twee woorden waren', 'Stemmen: {n}', 'deed maar alsof', 'had het andere woord', 'Alles is onthuld.'
  ],
  es: [
    '¿Quién disimula?', 'Todos conocen la palabra secreta menos una persona, que disimula. Decid algo cada uno y descubrid quién es.',
    'Escribid quién juega y pasaos el dispositivo. Todos ven la misma palabra secreta menos una persona, que tiene que disimular. Después el dispositivo queda en el centro. Por turnos, decid una palabra o una frase corta sobre la palabra secreta: lo bastante clara para que os crean, pero sin delatarla. Luego señalad juntos a alguien o votad en secreto en el dispositivo. Quien disimulaba aún puede adivinar la palabra. En la otra forma de jugar, una persona tiene una palabra distinta y parecida, y nadie sabe quién.',
    '¿Cómo queréis jugar?', 'Una persona no tiene palabra', 'Una persona tiene otra palabra', 'Lo sabe y disimula.', 'Las dos palabras se parecen y nadie sabe quién tiene la distinta.',
    'Quien disimula conoce el tema', 'Dos personas a la vez (a partir de {n} jugadores)', 'Empezar',
    '{n} de {m}', 'La palabra secreta', 'No tienes palabra', '¡Disimula!', 'Tema: {topic}', 'Tu palabra', 'Alguien tiene otra palabra',
    '¡Una palabra cada uno!', 'Por turnos, decid una palabra o una frase corta sobre la vuestra. Ni muy clara ni muy vaga.', 'Empieza {name}.', 'Una persona está disimulando.', 'Dos personas están disimulando.', 'Una persona tiene otra palabra.', 'Dos personas tienen otra palabra.',
    'Ya hemos señalado a alguien', 'Votar en secreto', 'A la de tres, cada uno señala a una persona. ¿Ya lo habéis hecho?', 'Sí, descubrir', 'Mirar otra vez', '¿Quién quiere mirar otra vez?', 'Volver',
    '¿Quién crees que es?', 'Primero elige a alguien.', 'Disimulaba: {names}', 'Aún se puede adivinar la palabra en voz alta. Descubridla después.', 'Descubrir la palabra', 'La palabra secreta era', 'Las dos palabras eran', 'Votos: {n}', 'disimulaba', 'tenía la otra palabra', 'Todo está descubierto.'
  ],
  fr: [
    'Qui fait semblant ?', 'Tout le monde connaît le mot secret, sauf une personne qui fait semblant. Dites chacun quelque chose et trouvez qui c’est.',
    'Inscrivez qui joue, puis faites passer l’appareil. Tout le monde voit le même mot secret, sauf une personne qui doit faire semblant. Ensuite, l’appareil reste au milieu. À tour de rôle, dites un mot ou une phrase courte sur le mot secret : assez clair pour qu’on vous croie, pas assez pour le trahir. Puis montrez quelqu’un du doigt tous ensemble ou votez en secret sur l’appareil. La personne qui faisait semblant peut encore deviner le mot. Dans l’autre façon de jouer, une personne a un mot différent mais proche, et personne ne sait qui.',
    'Comment voulez-vous jouer ?', 'Une personne n’a pas de mot', 'Une personne a un autre mot', 'Elle le sait et fait semblant.', 'Les deux mots sont proches, et personne ne sait qui a l’autre.',
    'La personne qui fait semblant connaît le thème', 'Deux personnes à la fois (à partir de {n} joueurs)', 'Commencer',
    '{n} sur {m}', 'Le mot secret', 'Tu n’as pas de mot', 'Fais semblant !', 'Thème : {topic}', 'Ton mot', 'Quelqu’un a un autre mot',
    'Un mot chacun !', 'À tour de rôle, dites un mot ou une phrase courte sur votre mot. Ni trop clair, ni trop vague.', '{name} commence.', 'Une personne fait semblant.', 'Deux personnes font semblant.', 'Une personne a un autre mot.', 'Deux personnes ont un autre mot.',
    'Nous avons montré quelqu’un', 'Voter en secret', 'À trois, chacun montre une personne du doigt. C’est fait ?', 'Oui, dévoiler', 'Regarder encore', 'Qui veut regarder encore une fois ?', 'Retour',
    'À ton avis, qui est-ce ?', 'Choisis d’abord quelqu’un.', 'Faisait semblant : {names}', 'On peut encore deviner le mot à voix haute. Dévoilez-le ensuite.', 'Dévoiler le mot', 'Le mot secret était', 'Les deux mots étaient', 'Voix : {n}', 'faisait semblant', 'avait l’autre mot', 'Tout est dévoilé.'
  ],
  ru: [
    'Кто притворяется?', 'Все знают секретное слово, а один человек только притворяется. Скажите каждый что-нибудь и найдите, кто это.',
    'Впишите, кто играет, и передавайте устройство по кругу. Все видят одно и то же секретное слово, и только один человек его не видит и должен притворяться. Потом устройство лежит посередине. По очереди говорите слово или короткую фразу о секретном слове: достаточно ясно, чтобы вам поверили, но не выдавая его. Затем все вместе покажите на кого-нибудь или тайно проголосуйте на устройстве. Кто притворялся, ещё может угадать слово. В другом варианте у одного человека другое, похожее слово, и никто не знает, у кого.',
    'Как будете играть?', 'У одного человека нет слова', 'У одного человека другое слово', 'Он это знает и притворяется.', 'Слова похожи, и никому не говорят, у кого другое.',
    'Кто притворяется, узнаёт тему', 'Сразу два человека (от {n} игроков)', 'Начать',
    '{n} из {m}', 'Секретное слово', 'У тебя нет слова', 'Притворяйся!', 'Тема: {topic}', 'Твоё слово', 'У кого-то другое слово',
    'Каждый по слову!', 'По очереди говорите слово или короткую фразу о своём слове. Не слишком ясно и не слишком туманно.', 'Начинает {name}.', 'Один человек притворяется.', 'Два человека притворяются.', 'У одного человека другое слово.', 'У двух человек другое слово.',
    'Мы уже показали на кого-то', 'Голосовать тайно', 'На счёт «три» каждый показывает на одного человека. Готово?', 'Да, раскрыть', 'Посмотреть ещё раз', 'Кто хочет посмотреть ещё раз?', 'Назад',
    'Как ты думаешь, кто это?', 'Сначала выбери кого-нибудь.', 'Без слова: {names}', 'Слово ещё можно угадать вслух. Раскройте его после этого.', 'Раскрыть слово', 'Секретное слово', 'Два слова', 'Голосов: {n}', 'без слова', 'другое слово', 'Всё раскрыто.'
  ],
  'zh-Hans': [
    '谁在装懂？', '大家都知道秘密词，只有一个人不知道，在装懂。每人说一句，找出是谁。',
    '先填写谁来玩，再把设备依次传下去。大家看到同一个秘密词，只有一个人看不到，得假装知道。然后把设备放在中间，轮流用一个词或一句短话描述秘密词：要让别人相信你知道，又不能说破。之后一起指向一个人，或在设备上秘密投票。装懂的人还可以猜一次秘密词。另一种玩法是有一个人拿到不同但相近的词，谁也不知道是谁。',
    '想怎么玩？', '有一个人没有词', '有一个人的词不一样', '这个人自己知道，要装懂。', '两个词很相近，谁也不知道谁的词不一样。',
    '告诉装懂的人是什么类别', '同时有两个人（至少{n}人时）', '开始',
    '第{n}位，共{m}位', '秘密词', '你没有词', '装作知道吧！', '类别：{topic}', '你的词', '有人的词不一样',
    '每人说一句！', '轮流用一个词或一句短话说说自己的词。别太明显，也别太含糊。', '由{name}开始。', '你们当中有一个人在装懂。', '你们当中有两个人在装懂。', '你们当中有一个人的词不一样。', '你们当中有两个人的词不一样。',
    '我们已经指好了', '秘密投票', '数到三，每人指向一个人。大家都指好了吗？', '是的，揭晓', '再看一次', '谁想再看一次？', '返回',
    '你觉得是谁？', '请先选一个人。', '装懂的是：{names}', '现在还可以大声猜一次秘密词，猜完再揭晓。', '揭晓秘密词', '秘密词是', '两个词是', '票数：{n}', '在装懂', '拿到另一个词', '全部揭晓。'
  ],
  ko: [
    '누가 아는 척할까?', '모두가 비밀 낱말을 알지만 한 사람만 모르고 아는 척해요. 한마디씩 하고 누구인지 찾아보세요.',
    '누가 하는지 적고 기기를 차례로 돌리세요. 모두 같은 비밀 낱말을 보지만 한 사람만 보지 못하고 아는 척해야 해요. 그다음 기기를 가운데 두고 돌아가며 비밀 낱말에 대해 한 낱말이나 짧은 문장을 말해요. 안다고 믿을 만큼 분명하게, 하지만 들키지 않게요. 그런 다음 다 함께 한 사람을 가리키거나 기기에서 몰래 투표해요. 아는 척한 사람은 낱말을 맞혀 볼 수 있어요. 다른 방법에서는 한 사람만 비슷한 다른 낱말을 받고, 누구인지 아무도 몰라요.',
    '어떻게 할까요?', '한 사람에게 낱말이 없어요', '한 사람의 낱말이 달라요', '그 사람은 그걸 알고 아는 척해요.', '두 낱말은 비슷하고, 누구 것이 다른지 아무도 몰라요.',
    '아는 척하는 사람에게 주제를 알려 주기', '두 사람이 함께 ({n}명부터)', '시작',
    '{m}명 중 {n}번째', '비밀 낱말', '낱말이 없어요', '아는 척하세요!', '주제: {topic}', '내 낱말', '누군가의 낱말은 달라요',
    '한마디씩!', '돌아가며 자기 낱말에 대해 한 낱말이나 짧은 문장을 말하세요. 너무 뚜렷하지도, 너무 흐릿하지도 않게요.', '먼저 시작해요: {name}', '한 사람이 아는 척하고 있어요.', '두 사람이 아는 척하고 있어요.', '한 사람의 낱말이 달라요.', '두 사람의 낱말이 달라요.',
    '모두 가리켰어요', '몰래 투표하기', '셋을 세면 저마다 한 사람을 가리켜요. 모두 했나요?', '네, 공개해요', '다시 보기', '누가 다시 볼까요?', '뒤로',
    '누구라고 생각하나요?', '먼저 한 사람을 고르세요.', '아는 척한 사람: {names}', '아직 낱말을 소리 내어 맞혀 볼 수 있어요. 그다음에 공개하세요.', '낱말 공개', '비밀 낱말', '두 낱말', '표: {n}', '아는 척했어요', '다른 낱말이었어요', '모두 공개했어요.'
  ],
  ja: [
    '知ったかぶりはだれ？', 'みんなが秘密の言葉を知っていますが、一人だけ知らないのに知っているふりをします。一言ずつ話して、だれかを見つけましょう。',
    '遊ぶ人の名前を入れて、端末を順番に回します。みんなは同じ秘密の言葉を見ますが、一人だけ見られず、知っているふりをします。そのあと端末をまん中に置き、順番に秘密の言葉について一言か短い文を話します。知っていると信じてもらえるように、でも言葉がばれないように。それから全員で一人を指さすか、端末でこっそり投票します。ふりをしていた人は、最後に言葉を当ててもかまいません。もう一つの遊び方では、一人だけ似ている別の言葉を受け取り、それがだれかはだれにもわかりません。',
    'どうやって遊びますか？', '一人だけ言葉がない', '一人だけ言葉がちがう', '本人は知っていて、ふりをします。', '二つの言葉は似ていて、だれの言葉がちがうかはわかりません。',
    'ふりをする人にもテーマを見せる', '同時に二人（{n}人以上のとき）', 'はじめる',
    '{m}人中{n}人目', '秘密の言葉', 'あなたの言葉はありません', '知っているふりをしよう', 'テーマ：{topic}', 'あなたの言葉', 'だれかの言葉はちがいます',
    '一人一言！', '順番に、自分の言葉について一言か短い文を話します。はっきりしすぎず、ぼんやりしすぎず。', '{name}さんから始めます。', '一人が知っているふりをしています。', '二人が知っているふりをしています。', '一人だけ言葉がちがいます。', '二人だけ言葉がちがいます。',
    '全員が指さした', 'こっそり投票する', '「せーの」で全員が一人を指さします。終わりましたか？', 'はい、見せる', 'もう一度見る', 'だれがもう一度見ますか？', '戻る',
    'だれだと思いますか？', '先に一人選んでください。', 'ふりをしていたのは：{names}', '声に出して秘密の言葉を当てることができます。そのあとで見せてください。', '秘密の言葉を見る', '秘密の言葉', '二つの言葉', '票：{n}', '知っているふり', '別の言葉', 'すべてわかりました。'
  ],
  ar: [
    'من يدّعي أنه يعرف؟', 'الجميع يعرفون الكلمة السرية إلا واحدًا يتصرف كأنه يعرفها. ليقل كل واحد شيئًا، ثم اكتشفوا من هو.',
    'اكتبوا أسماء اللاعبين ثم مرّروا الجهاز. يرى الجميع الكلمة السرية نفسها إلا شخصًا واحدًا عليه أن يتصرف كأنه يعرفها. ثم يوضع الجهاز في الوسط، ويقول كل واحد بدوره كلمة أو جملة قصيرة عن الكلمة السرية: واضحة بما يكفي ليصدّقه الآخرون، من غير أن تكشف الكلمة. بعد ذلك أشيروا معًا إلى شخص، أو صوّتوا سرًا على الجهاز. ومن لم يعرف الكلمة يمكنه أن يخمّنها. وفي الطريقة الأخرى يحصل شخص واحد على كلمة مختلفة لكنها قريبة، ولا أحد يعرف من هو.',
    'كيف تريدون اللعب؟', 'شخص واحد بلا كلمة', 'شخص واحد كلمته مختلفة', 'هو يعلم ذلك ويتصرف كأنه يعرف الكلمة.', 'الكلمتان متقاربتان، ولا أحد يعرف من معه الكلمة المختلفة.',
    'من لا يعرف الكلمة يرى الموضوع', 'شخصان معًا (ابتداءً من {n} لاعبين)', 'ابدأ',
    '{n} من {m}', 'الكلمة السرية', 'أنت بلا كلمة', 'تصرّف كأنك تعرفها!', 'الموضوع: {topic}', 'كلمتك', 'كلمة أحدكم مختلفة',
    'كلمة من كل واحد!', 'قولوا بالدور كلمة أو جملة قصيرة عن كلمتكم. لا واضحة جدًا ولا غامضة جدًا.', 'البداية مع {name}.', 'واحد منكم لا يعرف الكلمة.', 'اثنان منكم لا يعرفان الكلمة.', 'واحد منكم كلمته مختلفة.', 'اثنان منكم كلمتهما مختلفة.',
    'أشرنا إلى شخص', 'تصويت سري', 'عند العدد ثلاثة يشير كل واحد إلى شخص. هل فعلتم ذلك؟', 'نعم، اكشف', 'النظر مرة أخرى', 'من يريد أن ينظر مرة أخرى؟', 'رجوع',
    'من هو في رأيك؟', 'اختر شخصًا أولًا.', 'بلا كلمة: {names}', 'ما زال بالإمكان تخمين الكلمة بصوت عالٍ. اكشفوها بعد ذلك.', 'اكشف الكلمة', 'الكلمة السرية كانت', 'الكلمتان كانتا', 'الأصوات: {n}', 'بلا كلمة', 'الكلمة الأخرى', 'كُشف كل شيء.'
  ],
  pt: [
    'Quem está fingindo?', 'Todos conhecem a palavra secreta, menos uma pessoa, que finge. Cada um diz alguma coisa: descubram quem é.',
    'Escrevam quem vai jogar e passem o aparelho. Todos veem a mesma palavra secreta, menos uma pessoa, que precisa fingir. Depois o aparelho fica no meio. Um de cada vez, digam uma palavra ou frase curta sobre a palavra secreta: clara o bastante para acreditarem em vocês, sem entregar a palavra. Então apontem juntos para alguém ou votem em segredo no aparelho. Quem fingia ainda pode adivinhar a palavra. No outro modo, uma pessoa tem uma palavra diferente e parecida, e ninguém sabe quem.',
    'Como querem jogar?', 'Uma pessoa não tem palavra', 'Uma pessoa tem outra palavra', 'Ela sabe disso e finge.', 'As duas palavras são parecidas, e ninguém sabe quem tem a diferente.',
    'Quem finge fica sabendo o tema', 'Duas pessoas ao mesmo tempo (a partir de {n} jogadores)', 'Começar',
    '{n} de {m}', 'A palavra secreta', 'Você não tem palavra', 'Finja que sabe!', 'Tema: {topic}', 'Sua palavra', 'Alguém tem outra palavra',
    'Uma palavra cada um!', 'Um de cada vez, digam uma palavra ou frase curta sobre a sua. Nem clara demais, nem vaga demais.', '{name} começa.', 'Uma pessoa está fingindo.', 'Duas pessoas estão fingindo.', 'Uma pessoa tem outra palavra.', 'Duas pessoas têm outra palavra.',
    'Já apontamos para alguém', 'Votar em segredo', 'No três, cada um aponta para uma pessoa. Já fizeram isso?', 'Sim, revelar', 'Olhar de novo', 'Quem quer olhar de novo?', 'Voltar',
    'Quem você acha que é?', 'Escolha alguém primeiro.', 'Fingia: {names}', 'Ainda dá para adivinhar a palavra em voz alta. Revelem depois disso.', 'Revelar a palavra', 'A palavra secreta era', 'As duas palavras eram', 'Votos: {n}', 'fingia', 'tinha a outra palavra', 'Tudo foi revelado.'
  ],
  it: [
    'Chi fa finta?', 'Tutti conoscono la parola segreta tranne una persona, che fa finta. Dite qualcosa a testa e scoprite chi è.',
    'Scrivete chi gioca e passatevi il dispositivo. Tutti vedono la stessa parola segreta tranne una persona, che deve fare finta. Poi il dispositivo resta al centro. A turno dite una parola o una frase breve sulla parola segreta: abbastanza chiara da farvi credere, ma senza tradirla. Poi indicate insieme qualcuno oppure votate in segreto sul dispositivo. Chi faceva finta può ancora indovinare la parola. Nell’altro modo una persona ha una parola diversa ma vicina, e nessuno sa chi.',
    'Come volete giocare?', 'Una persona non ha la parola', 'Una persona ha un’altra parola', 'Lo sa e fa finta.', 'Le due parole sono vicine e nessuno sa chi ha quella diversa.',
    'Chi fa finta conosce il tema', 'Due persone insieme (da {n} giocatori)', 'Inizia',
    '{n} di {m}', 'La parola segreta', 'Non hai la parola', 'Fai finta!', 'Tema: {topic}', 'La tua parola', 'Qualcuno ha un’altra parola',
    'Una parola a testa!', 'A turno dite una parola o una frase breve sulla vostra. Né troppo chiara né troppo vaga.', 'Comincia {name}.', 'Una persona fa finta.', 'Due persone fanno finta.', 'Una persona ha un’altra parola.', 'Due persone hanno un’altra parola.',
    'Abbiamo indicato qualcuno', 'Vota in segreto', 'Al tre, ognuno indica una persona. L’avete fatto?', 'Sì, scopri', 'Guarda di nuovo', 'Chi vuole guardare di nuovo?', 'Indietro',
    'Secondo te chi è?', 'Prima scegli qualcuno.', 'Faceva finta: {names}', 'Si può ancora indovinare la parola ad alta voce. Scopritela dopo.', 'Scopri la parola', 'La parola segreta era', 'Le due parole erano', 'Voti: {n}', 'faceva finta', 'aveva l’altra parola', 'Tutto è scoperto.'
  ],
  pl: [
    'Kto tylko udaje?', 'Wszyscy znają tajne słowo, tylko jedna osoba udaje. Niech każdy coś powie, a potem odgadnijcie, kto to.',
    'Wpiszcie, kto gra, i podawajcie sobie urządzenie. Wszyscy widzą to samo tajne słowo, tylko jedna osoba nie i musi udawać. Potem urządzenie leży na środku. Po kolei mówcie słowo lub krótkie zdanie o tajnym słowie: na tyle jasno, by wam uwierzono, ale bez zdradzania go. Następnie wspólnie wskażcie kogoś albo zagłosujcie tajnie na urządzeniu. Kto udawał, może jeszcze odgadnąć słowo. W drugiej odmianie jedna osoba ma inne, podobne słowo i nikt nie wie kto.',
    'Jak chcecie grać?', 'Jedna osoba nie ma słowa', 'Jedna osoba ma inne słowo', 'Wie o tym i udaje.', 'Oba słowa są podobne i nikt nie wie, kto ma to inne.',
    'Kto udaje, poznaje temat', 'Dwie osoby naraz (od {n} graczy)', 'Zaczynamy',
    '{n} z {m}', 'Tajne słowo', 'Nie masz słowa', 'Udawaj, że masz!', 'Temat: {topic}', 'Twoje słowo', 'Ktoś ma inne słowo',
    'Każdy jedno słowo!', 'Po kolei mówcie słowo lub krótkie zdanie o swoim słowie. Nie za jasno i nie za mgliście.', 'Zaczyna {name}.', 'Jedna osoba tylko udaje.', 'Dwie osoby tylko udają.', 'Jedna osoba ma inne słowo.', 'Dwie osoby mają inne słowo.',
    'Już kogoś wskazaliśmy', 'Głosuj tajnie', 'Na trzy każdy wskazuje jedną osobę. Zrobione?', 'Tak, odkryj', 'Spójrz jeszcze raz', 'Kto chce spojrzeć jeszcze raz?', 'Wstecz',
    'Jak myślisz, kto to?', 'Najpierw kogoś wybierz.', 'Kto udawał: {names}', 'Można jeszcze głośno odgadnąć słowo. Odkryjcie je dopiero potem.', 'Odkryj słowo', 'Tajne słowo to', 'Dwa słowa to', 'Głosy: {n}', 'bez słowa', 'inne słowo', 'Wszystko jest odkryte.'
  ],
  tr: [
    'Kim biliyormuş gibi yapıyor?', 'Herkes gizli sözcüğü bilir, yalnızca bir kişi biliyormuş gibi yapar. Herkes bir şey söylesin, kim olduğunu bulun.',
    'Kimlerin oynadığını yazın ve cihazı sırayla verin. Herkes aynı gizli sözcüğü görür, yalnızca bir kişi göremez ve biliyormuş gibi yapmalıdır. Sonra cihaz ortada durur. Sırayla gizli sözcük hakkında bir sözcük ya da kısa bir cümle söyleyin: size inanacakları kadar açık, sözcüğü ele vermeyecek kadar kapalı. Ardından hep birlikte birini gösterin ya da cihazda gizlice oy verin. Biliyormuş gibi yapan kişi sözcüğü yine de tahmin edebilir. Diğer oynayışta bir kişide farklı ama yakın bir sözcük vardır ve kimde olduğunu kimse bilmez.',
    'Nasıl oynamak istersiniz?', 'Bir kişide sözcük yok', 'Bir kişide başka sözcük var', 'Bunu bilir ve biliyormuş gibi yapar.', 'İki sözcük birbirine yakındır ve farklısının kimde olduğunu kimse bilmez.',
    'Sözcüğü bilmeyen kişi konuyu görsün', 'Aynı anda iki kişi (en az {n} oyuncuyla)', 'Başla',
    '{n} / {m}', 'Gizli sözcük', 'Sende sözcük yok', 'Biliyormuş gibi yap!', 'Konu: {topic}', 'Senin sözcüğün', 'Birinin sözcüğü farklı',
    'Herkesten bir söz!', 'Sırayla kendi sözcüğünüz hakkında bir sözcük ya da kısa bir cümle söyleyin. Ne çok açık ne çok belirsiz.', 'İlk başlayan: {name}', 'Bir kişi biliyormuş gibi yapıyor.', 'İki kişi biliyormuş gibi yapıyor.', 'Bir kişide başka sözcük var.', 'İki kişide başka sözcük var.',
    'Birini gösterdik', 'Gizlice oy ver', 'Üç deyince herkes bir kişiyi gösterir. Bunu yaptınız mı?', 'Evet, aç', 'Yeniden bak', 'Kim yeniden bakmak istiyor?', 'Geri',
    'Sence kim?', 'Önce birini seç.', 'Biliyormuş gibi yapan: {names}', 'Sözcük hâlâ yüksek sesle tahmin edilebilir. Ondan sonra açın.', 'Sözcüğü aç', 'Gizli sözcük', 'İki sözcük', 'Oy: {n}', 'biliyormuş gibi yaptı', 'başka sözcük', 'Her şey açıldı.'
  ],
  uk: [
    'Хто лише вдає?', 'Усі знають таємне слово, а одна людина лише вдає. Нехай кожен щось скаже, а ви знайдіть, хто це.',
    'Впишіть, хто грає, і передавайте пристрій по колу. Усі бачать те саме таємне слово, лише одна людина його не бачить і мусить вдавати. Потім пристрій лежить посередині. По черзі кажіть слово або коротке речення про таємне слово: досить ясно, щоб вам повірили, але не виказуючи його. Далі разом покажіть на когось або таємно проголосуйте на пристрої. Хто вдавав, ще може відгадати слово. В іншому варіанті одна людина має інше, схоже слово, і ніхто не знає хто.',
    'Як гратимете?', 'Одна людина не має слова', 'Одна людина має інше слово', 'Вона це знає і вдає.', 'Слова схожі, і нікому не кажуть, у кого інше.',
    'Хто вдає, дізнається тему', 'Одразу дві людини (від {n} гравців)', 'Почати',
    '{n} з {m}', 'Таємне слово', 'У тебе немає слова', 'Вдавай, що знаєш!', 'Тема: {topic}', 'Твоє слово', 'У когось інше слово',
    'Кожен по слову!', 'По черзі кажіть слово або коротке речення про своє слово. Не надто ясно й не надто туманно.', 'Починає {name}.', 'Одна людина лише вдає.', 'Дві людини лише вдають.', 'Одна людина має інше слово.', 'Дві людини мають інше слово.',
    'Ми вже показали на когось', 'Голосувати таємно', 'На рахунок «три» кожен показує на одну людину. Готово?', 'Так, розкрити', 'Подивитися ще раз', 'Хто хоче подивитися ще раз?', 'Назад',
    'Як гадаєш, хто це?', 'Спершу вибери когось.', 'Хто вдавав: {names}', 'Слово ще можна вголос відгадати. Розкрийте його після цього.', 'Розкрити слово', 'Таємне слово', 'Два слова', 'Голосів: {n}', 'без слова', 'інше слово', 'Усе розкрито.'
  ],
  hi: [
    'कौन सिर्फ़ नाटक कर रहा है?', 'सबको गुप्त शब्द पता है, बस एक व्यक्ति को नहीं, जो जानने का नाटक करता है। सब एक-एक बात कहें और पता लगाएँ कि वह कौन है।',
    'लिखें कि कौन-कौन खेल रहा है, फिर डिवाइस बारी-बारी से दें। सब एक ही गुप्त शब्द देखते हैं, बस एक व्यक्ति नहीं देखता और उसे जानने का नाटक करना होता है। फिर डिवाइस बीच में रहता है। बारी-बारी से गुप्त शब्द के बारे में एक शब्द या छोटा वाक्य कहें: इतना साफ़ कि लोग मान लें, पर शब्द का पता न चले। फिर सब मिलकर किसी की ओर इशारा करें या डिवाइस पर गुप्त वोट दें। नाटक करने वाला तब भी शब्द का अंदाज़ा लगा सकता है। दूसरे तरीके में एक व्यक्ति के पास अलग पर मिलता-जुलता शब्द होता है, और किसी को पता नहीं कि किसके पास।',
    'कैसे खेलना है?', 'एक व्यक्ति के पास शब्द नहीं', 'एक व्यक्ति के पास अलग शब्द', 'उसे यह पता है और वह नाटक करता है।', 'दोनों शब्द मिलते-जुलते हैं, और किसी को पता नहीं कि अलग शब्द किसके पास है।',
    'नाटक करने वाले को विषय बताएँ', 'एक साथ दो लोग (कम से कम {n} खिलाड़ी)', 'शुरू करें',
    '{m} में से {n}', 'गुप्त शब्द', 'आपके पास शब्द नहीं है', 'जानने का नाटक करें!', 'विषय: {topic}', 'आपका शब्द', 'किसी का शब्द अलग है',
    'सब एक-एक बात कहें!', 'बारी-बारी से अपने शब्द के बारे में एक शब्द या छोटा वाक्य कहें। न बहुत साफ़, न बहुत धुँधला।', 'शुरुआत: {name}', 'आप में से एक सिर्फ़ नाटक कर रहा है।', 'आप में से दो सिर्फ़ नाटक कर रहे हैं।', 'आप में से एक का शब्द अलग है।', 'आप में से दो का शब्द अलग है।',
    'हमने किसी की ओर इशारा कर दिया', 'गुप्त वोट दें', 'तीन बोलते ही सब किसी एक की ओर इशारा करें। क्या सबने कर दिया?', 'हाँ, खोलें', 'फिर से देखें', 'कौन फिर से देखना चाहता है?', 'वापस',
    'आपके हिसाब से कौन है?', 'पहले किसी को चुनें।', 'नाटक किसका था: {names}', 'अब भी ज़ोर से बोलकर शब्द का अंदाज़ा लगाया जा सकता है। उसके बाद ही खोलें।', 'शब्द खोलें', 'गुप्त शब्द था', 'दोनों शब्द थे', 'वोट: {n}', 'सिर्फ़ नाटक', 'अलग शब्द', 'सब कुछ खुल गया।'
  ]
} satisfies Record<string, Row>;

/** The topics in the order of `TOPICS`. */
const TOPIC_ROWS: Readonly<Record<keyof typeof ROWS, string>> = {
  en: 'Food and drink|Animals|At home|Things to wear|Places|Nature and weather|Jobs|Sport and play|On the way|Everyday things',
  de: 'Essen und Trinken|Tiere|Zu Hause|Zum Anziehen|Orte|Natur und Wetter|Berufe|Sport und Spiel|Unterwegs|Rund um den Alltag',
  nl: 'Eten en drinken|Dieren|In huis|Om aan te trekken|Plaatsen|Natuur en weer|Beroepen|Sport en spel|Onderweg|Uit het dagelijks leven',
  es: 'Comida y bebida|Animales|En casa|Para ponerse|Lugares|Naturaleza y tiempo|Oficios|Deporte y juego|De viaje|Cosas de cada día',
  fr: 'À manger et à boire|Animaux|À la maison|À porter sur soi|Lieux|Nature et météo|Métiers|Sports et jeux|En route|La vie de tous les jours',
  ru: 'Еда и напитки|Животные|Дома|Что надевают|Места|Природа и погода|Профессии|Спорт и игры|В пути|Повседневная жизнь',
  'zh-Hans': '吃的和喝的|动物|家里|穿戴|地方|自然和天气|职业|运动和游戏|出行|日常生活',
  ko: '음식과 음료|동물|집 안|몸에 걸치는 것|장소|자연과 날씨|직업|운동과 놀이|길 위에서|일상생활',
  ja: '食べ物と飲み物|動物|家の中|身につける物|場所|自然と天気|仕事|スポーツと遊び|乗り物と旅|毎日の暮らし',
  ar: 'طعام وشراب|حيوانات|في البيت|ما نلبسه|أماكن|الطبيعة والطقس|مهن|رياضة ولعب|في الطريق|من الحياة اليومية',
  pt: 'Comidas e bebidas|Animais|Em casa|Para vestir|Lugares|Natureza e tempo|Profissões|Esporte e brincadeira|A caminho|Do dia a dia',
  it: 'Cibi e bevande|Animali|In casa|Da indossare|Luoghi|Natura e tempo|Mestieri|Sport e gioco|In viaggio|Vita di ogni giorno',
  pl: 'Jedzenie i picie|Zwierzęta|W domu|Do noszenia|Miejsca|Przyroda i pogoda|Zawody|Sport i zabawa|W drodze|Na co dzień',
  tr: 'Yiyecek ve içecek|Hayvanlar|Evde|Giyilenler ve takılanlar|Yerler|Doğa ve hava|Meslekler|Spor ve oyun|Yolda|Günlük yaşam',
  uk: 'Їжа та напої|Тварини|Удома|Що вдягають|Місця|Природа й погода|Професії|Спорт та ігри|У дорозі|Щоденне життя',
  hi: 'खाना-पीना|जानवर|घर में|पहनने की चीज़ें|जगहें|प्रकृति और मौसम|पेशे|खेल-कूद|सफ़र में|रोज़ की ज़िंदगी'
};

export const messages: GameMessages = withPartyMessages(Object.fromEntries(Object.entries(ROWS).map(([locale, row]) => [locale, {
  ...Object.fromEntries(KEYS.map((k, i) => [k, row[i] as string])),
  ...Object.fromEntries(TOPIC_ROWS[locale as keyof typeof ROWS].split('|').map((name, i) => [`topic.${TOPICS[i]}`, name]))
}])));
