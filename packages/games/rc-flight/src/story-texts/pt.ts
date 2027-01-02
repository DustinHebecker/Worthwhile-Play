import type { StoryTexts } from './en';

export const pt: StoryTexts = {
  say: {
    missions: 'Missões',
    number: 'Missão {n}',
    done: 'concluída',
    open: 'aberta',
    locked: 'bloqueada',
    progress: '{n} de {count} missões concluídas',
    unlock: 'Cada missão abre quando a anterior é concluída. Mais missões virão.',
    planes: 'Aeronave para esta missão',
    limit: 'Limite de tempo: {time}',
    limitEased: 'Limite de tempo: {time}, mais do que no começo',
    step: 'Tarefa {n}/{count}',
    far: '{far}\u00a0m',
    left: 'faltam {time}',
    reach: 'Voe para dentro da coluna de luz.',
    land: 'Pouse dentro do anel e fique parado.',
    takeWinch: 'Paire sobre a carga, “{rope}” e depois “{take}”.',
    takeClamp: 'Desça devagar bem em cima da carga e depois “{take}”.',
    drop: '“{release}” pouco antes do anel: o paraquedas leva a carga para baixo.',
    lowerWinch: 'Paire sobre o anel, “{rope}”, e “{release}” quando a carga estiver no chão.',
    lowerClamp: 'Pouse dentro do anel e depois “{release}”.',
    takeFrame: 'Desça bem em cima do módulo e depois “{take}”.',
    lowerFrame: 'Desça quase até o chão dentro do anel e depois “{release}” o módulo.',
    fly: 'Pelos portões, um após o outro.',
    crash: 'Caia dentro do anel, de propósito.',
    away: 'Afaste-se pelo menos {away}\u00a0m.',
    blast: 'Longe o bastante: “{blast}”.',
    blasted: 'Agora observe.',
    crew: 'Agora você pilota: {name}.',
    falls: 'A carga está descendo.',
    astray: 'Caiu fora do anel. Você já recebe uma nova carga.',
    film: 'Mantenha o nariz no alvo: {percent}\u00a0%',
    fill: 'Paire bem perto da água até o tanque encher.',
    skim: 'Voe baixo sobre a água até o tanque encher.',
    pour: 'Sobre o fogo: “{pour}”.',
    parts: '{n} de {count} feitos',
    stepDone: 'Tarefa concluída.',
    won: 'Missão cumprida',
    late: 'O tempo acabou',
    lateAbout: 'Nada se perdeu. Tente quantas vezes quiser.',
    lateEased: 'Nada se perdeu. Na próxima vez você terá mais tempo.',
    next: 'Próxima missão: {name}',
    all: 'Estas eram todas as missões até agora. Mais virão.',
    unsaved: 'Não foi possível salvar seu progresso neste aparelho.'
  },
  missions: {
    parcel: {
      title: 'O primeiro pacote',
      brief: 'Sua primeira encomenda como piloto de modelos: um pacote para a aldeia do outro lado do rio. Ele já está no compartimento. Dê uma volta sobre as pontes para conhecer o avião e depois solte-o sobre o anel. Ele tem paraquedas próprio.',
      done: 'O pacote chegou, e a notícia corre: aqui há quem entregue.'
    },
    pizza: {
      title: 'Pizza para dois terraços',
      brief: 'Dois terraços acima do rio fizeram pedidos. Pouse o drone com câmera ao lado do guarda-sol e solte a caixa; depois, para o segundo.',
      done: 'Ainda quente, escrevem. Já se fala em sobremesa.'
    },
    fetch: {
      title: 'Esquecido na fábrica',
      brief: 'Um pacote ficou entre os galpões da fábrica. Desta vez pegue-o você e leve-o ao anel no outro lado do pátio.',
      done: 'Encontrado e entregue. Buscar também dá certo.'
    },
    photo: {
      title: 'Um retrato do farol',
      brief: 'O escritório do porto precisa de fotos do farol de dois lados. Entre na coluna de luz, vire o nariz para a torre e mantenha-o ali até a foto ficar pronta.',
      done: 'Nítidas dos dois lados. Uma delas vai para a parede do escritório.'
    },
    medicine: {
      title: 'Remédio, e depressa',
      brief: 'Atrás do penhasco alguém espera um remédio, e a estrada está fechada. Primeiro passe pela coluna de luz que marca o caminho, depois solte-o sobre o anel. Desta vez o relógio corre.',
      done: 'Chegou a tempo. Obrigado, dizem, e dizem de coração.'
    },
    bulb: {
      title: 'Uma lâmpada para o farol',
      brief: 'A luz está apagada e a noite vem chegando. Desça a lâmpada até a plataforma da galeria, depois voe para a coluna de luz e tire uma foto da torre para quem cuida do farol.',
      done: 'O farol está pronto para a noite outra vez.'
    },
    cargo: {
      title: 'Duas caixas do navio',
      brief: 'O guindaste do navio está em conserto. Busque as duas caixas no convés com o guincho e coloque-as no anel do cais.',
      done: 'As duas caixas estão em terra, e o navio pode sair no horário.'
    },
    drill: {
      title: 'Exercício de incêndio',
      brief: 'Os bombeiros treinam com dois braseiros. Encha o tanque no rio, apague o primeiro, encha de novo e apague o segundo.',
      done: 'Os dois estão apagados. Os bombeiros anotam o seu número.'
    },
    mail: {
      title: 'Correio para o navio-museu',
      brief: 'Correio para o velho porta-aviões, e o vento vem em rajadas. Pouse no convés, leve a resposta a bordo e volte com ela para a plataforma no mar.',
      done: 'Pousar num navio com rajadas: nem todo mundo consegue.'
    },
    show: {
      title: 'A noite antes do parque',
      brief: 'O parque de diversões abre amanhã e quer fotos ao anoitecer: primeiro a roda-gigante, depois o trem da montanha-russa em movimento.',
      done: 'As fotos já estão nos cartazes.'
    },
    buoy: {
      title: 'A boia fugitiva',
      brief: 'Uma boia se soltou e está à deriva ao lado do navio-museu. Pesque-a da água com o guincho e coloque-a no anel do convés.',
      done: 'A boia voltou. Só precisa de uma corrente nova.'
    },
    baskets: {
      title: 'Três pacotes em volta do castelo',
      brief: 'Mantimentos para três acampamentos em volta das ruínas do castelo. Solte um pacote sobre cada anel, um após o outro. Cuidado com as torres.',
      done: 'Os três acampamentos estão abastecidos. Agora você também é conhecido no vale vizinho.'
    },
    snow: {
      title: 'Presos na neve',
      brief: 'A cabana na crista está presa na neve e precisa de remédio. Passe pela coluna de luz na encosta e depois desça a caixa no anel ao lado da cabana. Está nevando e o vento vem em rajadas.',
      done: 'O fogão está quente, o remédio chegou, e eles acenam com um cachecol vermelho.'
    },
    modules: {
      title: 'Uma máquina, três ofícios',
      brief: 'Seu helicóptero guindaste leva uma caixa, mas este trabalho precisa de um guincho. Coloque a caixa no anel, pegue o módulo do guincho na armação e suba com ele o caixote para o navio.',
      done: 'Três ofícios numa máquina. O porto vai se lembrar.'
    },
    walkway: {
      title: 'Uma passarela de três vigas',
      brief: 'Uma passarela curta será feita acima do rio. Coloque três vigas sobre os dormentes, cada uma no seu anel, uma após a outra.',
      done: 'Encaixa. Os primeiros passeantes já estão passando.'
    },
    cavern: {
      title: 'Luz para a caverna',
      brief: 'Dois acampamentos de pesquisadores precisam de lâmpadas. Leve uma ao primeiro salão e outra ao salão dos cristais. As lâmpadas são frágeis, e a caverna é estreita.',
      done: 'Agora eles veem o que vinham anotando o tempo todo.'
    },
    crash: {
      title: 'Teste de impacto',
      brief: 'Um fabricante de blocos de espuma quer saber quanto eles aguentam. Dê uma volta pela coluna de luz e depois voe direto contra o muro. Desta vez, essa é a encomenda. Não há ninguém por perto.',
      done: 'Os blocos aguentaram. O avião também, mais ou menos.'
    },
    roof: {
      title: 'Um jardim no telhado',
      brief: 'O telhado com os anéis vai ficar verde. Há dois vasos na calçada. Leve os dois para cima e pouse-os com cuidado.',
      done: 'O primeiro jardim da rua com vista para todos os outros.'
    },
    smoke: {
      title: 'Fumaça na encosta',
      brief: 'Acima do penhasco, capim seco queima em dois lugares. Voe com o avião de combate a incêndio baixo sobre o mar até o tanque encher e solte a água sobre a fumaça. Você tem seis minutos.',
      done: 'Os dois estão apagados antes de o vento virar. Belo voo.'
    },
    relay: {
      title: 'Duas aeronaves, um pacote',
      brief: 'Um pacote que vem de longe. Traga-o com o hidroavião gigante e pouse na baía diante da plataforma. Ali o helicóptero marítimo assume e o leva ao navio-museu.',
      done: 'Da asa ao rotor, e ninguém molhou os pés.'
    },
    seeds: {
      title: 'Sementes raras',
      brief: 'Dois pacotes de sementes raras estão entre as palmeiras. Entre por uma porta da estufa, busque-os um após o outro e leve-os ao anel diante da porta sul.',
      done: 'Amanhã serão semeadas. Uma das plantas vai levar seu nome de piloto.'
    },
    express: {
      title: 'Expresso noturno',
      brief: 'Procura-se mensageiro para a noite: com o drone de corrida pelas ruas iluminadas, por todos os portões, em no máximo dois minutos.',
      done: 'Entregue antes de o sinal abrir.'
    },
    fog: {
      title: 'Na neblina',
      brief: 'Há neblina sobre o porto, e uma peça de reposição precisa chegar ao cais. Voe de luz em luz e coloque a caixa no anel.',
      done: 'Ninguém viu você chegar, mas todos estão contentes que chegou.'
    },
    charge: {
      title: 'Mestre de detonação',
      brief: 'Na pedreira ainda há um bloco de rocha no caminho; ele tem um X vermelho. Hoje ninguém trabalha lá. Coloque a carga ao lado, afaste-se pelo menos 45 metros e aperte o botão.',
      done: 'Agora é cascalho. De uma distância segura, foi até bonito.'
    },
    relic: {
      title: 'Um achado antigo',
      brief: 'No canteiro de obras apareceu algo de muito tempo atrás. Os especialistas esvaziaram a área e dizem: pode ser movido, mas com delicadeza. Leve-o no cabo até o círculo de blocos, afaste-se e detone-o ali.',
      done: 'Um baque, uma nuvem, e a obra pode continuar. Obrigado pela mão firme.'
    },
    supplies: {
      title: 'Um porão cheio de caixas',
      brief: 'A pedreira precisa de mantimentos para a semana toda. O avião de transporte tem quatro caixas no porão. Entre voando pelo corte na colina e solte as quatro dentro do anel, numa passagem ou em várias.',
      done: 'Quatro paraquedas de uma vez: a pedreira inteira teria aplaudido.'
    },
    mast: {
      title: 'Três andares acima',
      brief: 'Um mastro de rádio está sendo equipado: uma caixa para o primeiro piso, uma para o segundo, uma lâmpada para o topo. Seu helicóptero guindaste está com o guincho na armação. O vento vem em rajadas, então vá com calma.',
      done: 'A lâmpada está acesa. À noite dá para vê-la da aldeia.'
    }
  }
};
