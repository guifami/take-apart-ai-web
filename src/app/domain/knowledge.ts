import { Mood } from './mood';
import { PartId, Place, isMemory, memoryIndex } from './parts';

/** Something that the visitor can do with one click on the bubble, and that Pino also does when asked. */
export type Deed =
  | { kind: 'look'; place: Place }
  | { kind: 'pull'; part: PartId }
  | { kind: 'restore'; part: PartId }
  | { kind: 'restore-all' }
  | { kind: 'leave' }
  | { kind: 'tour' }
  | { kind: 'next' }
  | { kind: 'open'; open: boolean }
  | { kind: 'lights'; on: boolean }
  | { kind: 'share' }
  | { kind: 'code' };

export interface Choice {
  label: string;
  deed: Deed;
}

export interface Speech {
  text: string;
  mood: Mood;
  choices: readonly Choice[];
}

/** The real numbers of the page, so that Pino never says one that is out of date. */
export interface Facts {
  /** How many numbers the network that writes has. */
  parameters: string;
  words: string;
  stories: string;
  phrases: string;
  earParameters: string;
  /** The result of Pino in the exam, as in 91%. */
  earGrade: string;
  temperature: string;
  watts: string;
  /** From 0 to 100, or a dash while it is being measured. */
  accuracy: string;
  /** Some of the words kept in one memory. */
  wordsIn(memory: number): string;
}

const choice = (label: string, deed: Deed): Choice => ({ label, deed });
const TOUR = choice('Conhecer as peças', { kind: 'tour' });
const BACK = choice('Voltar', { kind: 'leave' });
const FIX = choice('Pôr tudo de volta', { kind: 'restore-all' });
const PULL_MEMORY = choice('Arrancar uma memória', { kind: 'pull', part: 'memory-3' });
const SEE_CHIP = choice('Ver o chip', { kind: 'look', place: 'chip' });

const say = (text: string, mood: Mood = 'happy', ...choices: Choice[]): Speech => ({
  text,
  mood,
  choices,
});

export function partName(place: Place): string {
  if (isMemory(place)) {
    return `Memória ${memoryIndex(place) + 1}`;
  }
  return {
    board: 'Placa de circuito',
    shroud: 'Carcaça',
    fans: 'Ventoinhas',
    heatsink: 'Dissipador',
    power: 'Reguladores',
    chip: 'Chip',
    cable: 'Cabo de energia',
  }[place];
}

export const greeting = (): Speech =>
  say(
    'Oi, eu sou o Pino! Esta placa está rodando uma IA de verdade, que inventa histórias. Vamos ver o que acontece se a gente arrancar umas peças?',
    'happy',
    PULL_MEMORY,
    TOUR,
  );

/** What a part does, told when the visitor looks at it. */
export function about(place: Place, facts: Facts): Speech {
  if (isMemory(place)) {
    const memory = memoryIndex(place);
    return say(
      `Esta memória guarda 1 de cada 8 números que a IA aprendeu. Moram aqui palavras como ${facts.wordsIn(memory)}. Arranque e veja a IA perder o sentido delas.`,
      'curious',
    );
  }
  return say(
    {
      board:
        'As linhas finas são trilhas de cobre. É por elas que os números saem das memórias e chegam ao chip, bilhões de vezes por segundo numa placa de verdade.',
      shroud:
        'A carcaça protege as peças e deixa a placa bonita. Para a IA ela não faz diferença nenhuma. Pode arrancar sem dó.',
      fans: 'As ventoinhas sopram ar frio no metal de baixo. Sem elas a IA continua acertando, só que o chip esquenta e precisa andar devagar.',
      heatsink:
        'O dissipador tira o calor do chip pelos tubos de cobre e espalha em 118 lâminas de alumínio. É a peça que separa uma IA de uma torradeira.',
      power:
        'Os reguladores baixam os 12 volts da tomada para cerca de 1 volt, que é o que o chip aguenta. Esta metade sai. A outra segura as pontas.',
      chip: 'Aqui acontece a conta. Cada quadrado aceso é uma cabeça de atenção, que escolhe para quais palavras olhar antes de escrever a próxima. Desligue algumas ali embaixo.',
      cable: `Toda a energia entra por aqui: ${facts.watts} watts agora. Dá para acender umas 35 lâmpadas de LED com a placa trabalhando a toda.`,
    }[place],
    'curious',
  );
}

/** What happens when a part leaves, told at that moment. */
export function pulled(part: PartId, memoriesOut: number): Speech {
  if (isMemory(part)) {
    if (memoriesOut === 1) {
      return say(
        'Ai! Um oitavo do que ela sabia foi embora. Continue lendo a história: ela vai tropeçar.',
        'alarmed',
        choice('Pôr de volta', { kind: 'restore', part }),
      );
    }
    return memoriesOut < 8
      ? say(
          `${memoriesOut} memórias a menos. Agora ela costuma travar na mesma palavra, porque perdeu as contas que a levariam adiante.`,
          'sad',
          FIX,
        )
      : say(
          'Sem memória nenhuma, sobra um chip perfeito que não sabe nada. O conhecimento de uma IA são os números guardados.',
          'sad',
          FIX,
        );
  }
  const back = choice('Pôr de volta', { kind: 'restore', part });
  const [text, mood] = (
    {
      shroud: ['Viu? A história nem piscou. A carcaça só protege.', 'happy'],
      fans: [
        'Sem vento, o calor fica preso no metal. Olhe a temperatura: quando passar de 83 °C, o chip vai frear para se proteger.',
        'alarmed',
      ],
      heatsink: [
        'Corre! O calor não tem mais para onde ir. A 105 °C a placa desliga sozinha.',
        'alarmed',
      ],
      power: [
        'Metade da energia se foi. Ela pensa igual, só que na metade da velocidade.',
        'curious',
      ],
      chip: [
        'Sem chip, ninguém faz a conta. O que ela sabe continua guardado nas memórias, mas não sai nada.',
        'sad',
      ],
      cable: [
        'Apagou. Nada se perdeu: o que ela sabe está salvo em um arquivo. Ligue e ela volta igual.',
        'asleep',
      ],
    } satisfies Record<Exclude<PartId, `memory-${number}`>, [string, Mood]>
  )[part];
  return say(text, mood, back);
}

/** Things that happen by themselves. */
export type Event = 'slow' | 'tripped' | 'back' | 'whole' | 'silent' | 'measured';

export function happened(event: Event, facts: Facts): Speech {
  return {
    slow: say(
      'Passou de 83 °C. Para não queimar, o chip baixou a velocidade. As palavras estão saindo mais devagar, reparou?',
      'alarmed',
      FIX,
    ),
    tripped: say(
      'Desligou no meio da frase! A placa preferiu parar a derreter. Devolva o dissipador e espere esfriar.',
      'sad',
      choice('Devolver o dissipador', { kind: 'restore', part: 'heatsink' }),
    ),
    back: say('Voltou! E lembra de tudo, como se nada tivesse acontecido.', 'happy'),
    whole: say(
      'Tudo no lugar. Ela voltou a acertar como antes: o que ela sabia não mudou, só estava fora da placa.',
      'happy',
      TOUR,
    ),
    silent: say(
      'Você desligou todas as cabeças. Agora ela escreve olhando só para a última palavra, sem lembrar do resto da frase.',
      'curious',
    ),
    measured: say(
      `Medi de novo com histórias que ela nunca leu: agora acerta ${facts.accuracy} das palavras.`,
      'sad',
      choice('Arrancar outra', { kind: 'pull', part: 'memory-0' }),
      FIX,
    ),
  }[event];
}

export interface Stop {
  place: Place | null;
  text: string;
}

/** The visit, from the box to the neurons. */
export const tour = (facts: Facts): Stop[] => [
  {
    place: 'board',
    text: 'Isto é uma placa de vídeo, o computador onde as IAs rodam. Vamos desmontar de cima para baixo.',
  },
  {
    place: 'fans',
    text: 'Pensar esquenta! Cada palavra custa milhões de contas, e conta vira calor. As ventoinhas levam esse calor embora.',
  },
  {
    place: 'heatsink',
    text: 'O calor sobe do chip por tubos de cobre e se espalha em 118 lâminas finas. Sem isto, a placa desliga em segundos.',
  },
  {
    place: 'memory-6',
    text: `Aqui mora o conhecimento: ${facts.parameters} números, divididos em oito memórias. Nenhuma guarda uma frase pronta. O que ela sabe está espalhado.`,
  },
  {
    place: 'chip',
    text: 'O chip busca esses números e multiplica. Os oito quadrados são as cabeças de atenção, que decidem quais palavras importam agora.',
  },
  {
    place: 'power',
    text: 'Os reguladores entregam a energia bem certinha para o chip. Menos energia, menos palavras por segundo.',
  },
  {
    place: null,
    text: 'O resultado é a história ali embaixo. A IA dá uma chance para cada palavra e sorteia uma. Clique em outra opção e mude o rumo da história.',
  },
  {
    place: null,
    text: `O que é real: a rede neural, as palavras e o acerto, calculados agora no seu navegador. O que é simulado: calor, energia e velocidade. Agora é com você. O que vamos arrancar?`,
  },
];

const ASK_MORE = [
  choice('O que é atenção?', { kind: 'look', place: 'chip' }),
  PULL_MEMORY,
] as const;

/** The answer to each subject that the ear can hear. The ones about parts come from `about`. */
export function answer(intent: string, facts: Facts): Speech {
  const answers: Record<string, Speech> = {
    hello: say(
      'Oi! Pergunte o que quiser sobre a placa, ou mande eu arrancar uma peça.',
      'happy',
      PULL_MEMORY,
      TOUR,
    ),
    'how-are-you': say(
      `Tudo ótimo, e a placa está a ${facts.temperature}. Acima de 83 °C eu começo a suar.`,
      'happy',
    ),
    'who-are-you': say(
      'Sou o Pino. O nome vem dos pinos dourados do chip, iguais aos da minha antena. Eu explico a placa e ajudo a desmontar.',
      'happy',
      TOUR,
    ),
    'how-you-work': say(
      `Eu também sou uma rede neural, com ${facts.earParameters} números. Ela lê sua pergunta e escolhe o assunto. A resposta é um texto que já estava pronto, por isso não invento nada. Acertei ${facts.earGrade} em perguntas que nunca tinha lido.`,
      'happy',
    ),
    'what-can-you-do': say(
      'Você pode arrancar peças, escolher as palavras da história, girar a placa e apagar a luz. E pode mandar em mim: escreva “arranca o dissipador”.',
      'happy',
      TOUR,
      choice('Apagar a luz', { kind: 'lights', on: false }),
    ),
    thanks: say('Por nada! Volte quando quiser quebrar mais alguma coisa.', 'happy'),
    compliment: say(
      'Obrigado! Fiquei até com as bochechas rosadas. Elas já eram, mas vale.',
      'happy',
    ),
    bye: say('Tchau! Vou cuidar da placa. Se ela esquentar, eu grito.', 'happy', FIX),
    joke: say(
      'Por que a IA foi ao médico? Porque estava com a memória fraca. Tá, agora arranque uma e veja que é verdade.',
      'happy',
      PULL_MEMORY,
    ),
    'next-word': say(
      'A IA dá uma chance para cada palavra que conhece e sorteia uma, com peso. As barras ali embaixo são as cinco mais prováveis. Ela faz isso palavra por palavra, sem saber o fim.',
      'curious',
    ),
    token: say(
      'Token é o pedaço de texto que a IA lê de cada vez. Nesta, cada palavra é um token. Nas IAs grandes, uma palavra comprida vira vários.',
      'curious',
    ),
    attention: say(
      'Atenção é o jeito da IA de olhar para trás. Antes de escrever, cada cabeça escolhe quais palavras da frase importam. Veja o chip: as linhas da história mostram para onde ela olha.',
      'curious',
      SEE_CHIP,
    ),
    weights: say(
      `O conhecimento dela são ${facts.parameters} números, chamados de pesos ou parâmetros. Cada memória guarda uma fatia. Sem uma fatia, algumas palavras perdem o sentido.`,
      'curious',
      PULL_MEMORY,
    ),
    training: say(
      `Ela leu ${facts.stories} historinhas e foi ajustando os números até adivinhar a próxima palavra. Levou uns dois minutos. Agora ela só usa o que aprendeu: conversar não muda nada nela.`,
      'curious',
    ),
    nonsense: say(
      'Ela não sabe o que é verdade. Só sabe qual palavra costuma vir depois. Com peças faltando, essa conta sai errada e ela segue confiante do mesmo jeito. Nas IAs grandes isso ganhou o nome de alucinação.',
      'curious',
    ),
    size: say(
      `Ela é minúscula: conhece ${facts.words} palavras e só conta historinhas. As IAs famosas têm bilhões de números e muitas placas, mas a receita é a mesma: atenção, multiplicação e sorteio.`,
      'curious',
      ...ASK_MORE,
    ),
    real: say(
      'A rede neural é real e roda agora no seu navegador: o texto, as chances e o acerto são calculados na hora. O calor, a energia e a velocidade são simulados. E a placa é um desenho em 3D, não um produto.',
      'happy',
    ),
    temperature: say(
      `Agora estamos a ${facts.temperature}. Cada conta gasta energia, e energia vira calor. Com 83 °C o chip freia. Com 105 °C a placa desliga.`,
      'curious',
      choice('Arrancar o dissipador', { kind: 'pull', part: 'heatsink' }),
    ),
    speed: say(
      'A velocidade depende do chip: se esquenta ou falta energia, ele freia. Aqui eu deixei tudo em câmera lenta, para dar tempo de ler.',
      'curious',
      choice('Arrancar os reguladores', { kind: 'pull', part: 'power' }),
    ),
    accuracy: say(
      `É uma prova: escondo a próxima palavra de histórias que ela nunca leu e vejo se ela adivinha. Agora o acerto é ${facts.accuracy}. Nem inteira ela chega a 100%, porque muitas palavras serviriam.`,
      'curious',
    ),
    energy: say(
      `A placa está gastando ${facts.watts} watts, num número simulado, parecido com o das placas de verdade. Quase tudo vira calor.`,
      'curious',
    ),
    author: say(
      'Quem me criou foi o Guilherme. O código desta página e de outros projetos está no GitHub.',
      'happy',
      choice('Abrir o GitHub', { kind: 'code' }),
    ),
    technology: say(
      'A página é feita com Angular e Three.js, sem servidor. Cada peça, textura e luz é desenhada por código, sem nenhum modelo 3D pronto. As duas redes foram treinadas com PyTorch e rodam aqui em TypeScript.',
      'happy',
      choice('Ver o código', { kind: 'code' }),
    ),
    code: say(
      'O código está aberto no GitHub, com o treino das redes e o passo a passo para rodar no seu computador.',
      'happy',
      choice('Abrir o GitHub', { kind: 'code' }),
    ),
    privacy: say(
      'Sua pergunta não sai daqui. As duas redes rodam dentro do seu navegador, e a página não guarda nem envia o que você escreve.',
      'happy',
    ),
    restore: say('Pronto, tudo de volta ao lugar.', 'happy'),
    explode: say('Abrindo! Agora dá para ver cada camada.', 'happy'),
    assemble: say('Fechada. Parece simples por fora, né?', 'happy'),
    'lights-off': say(
      'Agora sim! Os pontinhos são os números indo das memórias para o chip.',
      'curious',
      SEE_CHIP,
    ),
    'lights-on': say('Luz acesa!', 'happy'),
    photo: say(
      'Faço uma foto da placa com a história que a IA está escrevendo.',
      'happy',
      choice('Compartilhar foto', { kind: 'share' }),
    ),
    tour: say('', 'happy'),
  };
  return answers[intent] ?? lost();
}

/** When nothing that was heard is certain enough. */
export const lost = (): Speech =>
  say(
    'Essa eu não sei. Fui treinado só para falar desta placa e da IA que roda nela. Que tal uma destas?',
    'curious',
    SEE_CHIP,
    PULL_MEMORY,
    TOUR,
  );

/** What has to be done when somebody asks for it in writing. */
export function order(intent: string, free: readonly PartId[]): Deed | null {
  const [verb, ...rest] = intent.split('-');
  const part = rest.join('-');
  if (verb === 'explain' || verb === 'remove') {
    // "The memory" means the first one that is still there.
    const place = part === 'memory' ? (free.find(isMemory) ?? 'memory-0') : (part as Place);
    return verb === 'explain' || place === 'board'
      ? { kind: 'look', place }
      : { kind: 'pull', part: place };
  }
  const orders: Record<string, Deed> = {
    restore: { kind: 'restore-all' },
    explode: { kind: 'open', open: true },
    assemble: { kind: 'open', open: false },
    'lights-off': { kind: 'lights', on: false },
    'lights-on': { kind: 'lights', on: true },
    tour: { kind: 'tour' },
  };
  return orders[intent] ?? null;
}
