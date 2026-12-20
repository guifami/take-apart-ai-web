import { DOCUMENT, Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import {
  Choice,
  Deed,
  Event,
  Facts,
  Speech,
  about,
  answer,
  greeting,
  happened,
  lost,
  order,
  partName,
  pulled,
  tour,
} from '../domain/knowledge';
import { Mood } from '../domain/mood';
import { PARTS, PartId, Place, isMemory } from '../domain/parts';
import { STOPS_AT } from '../domain/health';
import { Voice } from '../ports/voice';
import { Workbench } from './workbench';

/** Below this, Pino prefers to say that it did not understand. */
export const CERTAIN_ENOUGH = 0.3;
const LETTER_MS = 22;
/** Enough to read what was said before. */
const PAUSE_MS = 1700;
/** With the layers a little apart, the card shows that it has an inside. */
const HALF_OPEN = 0.4;

export const REPOSITORY = 'https://github.com/guifami/take-apart-ai-web';

const whole = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent' });

/** Pino: knows what to say, remembers where the visit is and carries out what people ask. */
@Injectable()
export class Guide implements OnDestroy {
  private readonly bench = inject(Workbench);
  private readonly voice = inject(Voice);
  private readonly window = inject(DOCUMENT).defaultView!;
  private readonly speech = signal<Speech>(greeting());
  private readonly letters = signal(0);
  private typing: ReturnType<typeof setInterval> | undefined;
  private later: ReturnType<typeof setTimeout> | undefined;

  readonly calm = this.window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly focus = signal<Place | null>(null);
  readonly open = signal(HALF_OPEN);
  readonly dark = signal(false);
  readonly aloud = signal(false);
  /** What the network of Pino heard in the last question. */
  readonly heard = signal<string | null>(null);
  /** The position in the visit, or null out of it. */
  readonly stop = signal<number | null>(null);
  /** Asks the page for what only the page can do. */
  readonly wishes = new Subject<'share' | 'code'>();

  readonly text = computed(() => this.speech().text);
  readonly typed = computed(() => this.text().slice(0, this.letters()));
  readonly talking = computed(() => this.letters() < this.text().length);
  readonly choices = computed<readonly Choice[]>(() => {
    const stop = this.stop();
    if (stop !== null) {
      const last = stop === tour(this.facts()).length - 1;
      return last
        ? [...greeting().choices.slice(0, 1), { label: 'Só olhar', deed: { kind: 'leave' } }]
        : [
            { label: 'Próxima', deed: { kind: 'next' } },
            { label: 'Parar a visita', deed: { kind: 'leave' } },
          ];
    }
    const place = this.focus();
    if (place === null) {
      return this.speech().choices;
    }
    const leave: Choice = { label: 'Voltar', deed: { kind: 'leave' } };
    if (place === 'board') {
      return [leave];
    }
    return this.bench.removed().has(place)
      ? [{ label: 'Pôr de volta', deed: { kind: 'restore', part: place } }, leave]
      : [{ label: 'Arrancar', deed: { kind: 'pull', part: place } }, leave];
  });
  readonly mood = computed<Mood>(() => {
    if (this.talking()) {
      return this.speech().mood;
    }
    const { temperature } = this.bench.health();
    if (!this.bench.running()) {
      return 'asleep';
    }
    if (temperature > STOPS_AT - 17) {
      return 'alarmed';
    }
    return this.bench.memoriesOut() > 1 ? 'sad' : this.focus() ? 'curious' : 'happy';
  });

  readonly facts = computed<Facts>(() => {
    const networks = this.bench.networks;
    const accuracy = this.bench.accuracy();
    const { temperature, watts } = this.bench.health();
    const story = networks?.storyteller;
    const ear = networks?.ear;
    const grade = ear ? ear.file.exam.right / ear.file.exam.total : 0;
    return {
      parameters: whole.format(story?.parameters ?? 0),
      words: whole.format((story?.file.vocabulary.length ?? 1) - 1),
      stories: whole.format(story?.file.stories ?? 0),
      phrases: whole.format(ear?.file.phrases ?? 0),
      earParameters: whole.format(ear?.parameters ?? 0),
      earGrade: percent.format(grade),
      temperature: `${whole.format(temperature)} °C`,
      watts: whole.format(watts),
      accuracy: accuracy === null ? '—' : percent.format(accuracy),
      wordsIn: (memory) =>
        (story?.wordsIn(memory) ?? [])
          .filter((word) => word.length > 3)
          .slice(0, 3)
          .map((word) => `“${word}”`)
          .join(', ')
          .replace(/, ([^,]*)$/, ' e $1'),
    };
  });

  constructor() {
    this.bench.events.subscribe((event) => this.notice(event));
    this.say(greeting());
  }

  ngOnDestroy(): void {
    clearInterval(this.typing);
    clearTimeout(this.later);
    this.voice.hush();
  }

  ask(question: string): void {
    const ear = this.bench.networks?.ear;
    if (!question.trim() || !ear) {
      return;
    }
    const { intent, certainty } = ear.hear(question);
    this.stop.set(null);
    if (certainty < CERTAIN_ENOUGH || intent === 'unknown') {
      this.look(null);
      this.say(lost());
      this.heard.set('Não reconheci o assunto');
      return;
    }
    const deed = order(
      intent,
      PARTS.filter((part) => !this.bench.removed().has(part)),
    );
    if (deed) {
      this.carryOut(deed);
    } else {
      this.look(null);
    }
    if (!deed || !['look', 'pull', 'tour'].includes(deed.kind)) {
      this.say(answer(intent, this.facts()));
    }
    this.heard.set(`Entendi: ${subject(intent)} (${percent.format(certainty)} de certeza)`);
  }

  carryOut(deed: Deed): void {
    switch (deed.kind) {
      case 'look':
        return this.visit(deed.place);
      case 'pull':
        return this.pull(deed.part);
      case 'restore':
        return this.restore(deed.part);
      case 'restore-all':
        this.leave();
        return this.bench.restoreAll();
      case 'leave':
        return this.goHome();
      case 'tour':
        return this.goTo(0);
      case 'next':
        return this.goTo(this.stop()! + 1);
      case 'open':
        this.leave();
        return this.open.set(deed.open ? 1 : 0);
      case 'lights':
        return this.dark.set(!deed.on);
      case 'share':
      case 'code':
        return this.wishes.next(deed.kind);
    }
  }

  /** Somebody touched a part, or the empty space around the card. */
  visit(place: Place | null): void {
    if (place === null) {
      if (this.focus() !== null) {
        this.goHome();
      }
      return;
    }
    this.stop.set(null);
    this.look(place);
    this.say(about(place, this.facts()));
  }

  pull(part: PartId): void {
    const { removed } = this.bench;
    // With that memory already out, any other will do.
    const free = PARTS.find((other) => isMemory(other) && !removed().has(other));
    const chosen = isMemory(part) && removed().has(part) ? (free ?? part) : part;
    if (removed().has(chosen)) {
      return;
    }
    this.leave();
    this.bench.pull(chosen);
    this.say(pulled(chosen, this.bench.memoriesOut()));
  }

  restore(part: PartId): void {
    this.leave();
    this.bench.restore(part);
    if (this.bench.removed().size) {
      this.say({ text: `${partName(part)} de volta ao lugar.`, mood: 'happy', choices: [] });
    }
  }

  /** Somebody touched the robot. */
  poke(): void {
    const laughs = ['Ei, faz cócegas!', 'Opa! Cuidado com a minha antena.', 'Hihi. De novo!'];
    this.say({
      ...greeting(),
      text: laughs[Math.floor(Math.random() * laughs.length)],
    });
  }

  toggleVoice(): void {
    this.aloud.update((aloud) => !aloud);
    if (this.aloud()) {
      this.voice.speak(this.text());
    } else {
      this.voice.hush();
    }
  }

  private goHome(): void {
    this.leave();
    this.say({ ...greeting(), text: 'Beleza. Escolha outra peça, ou pergunte o que quiser.' });
  }

  private goTo(stop: number): void {
    const { place, text } = tour(this.facts())[stop];
    this.look(place);
    this.stop.set(stop);
    this.say({ text, mood: place ? 'curious' : 'happy', choices: [] });
  }

  private leave(): void {
    this.stop.set(null);
    this.look(null);
  }

  private look(place: Place | null): void {
    this.focus.set(place);
    this.heard.set(null);
  }

  private notice(event: Event): void {
    const tell = () => this.say(happened(event, this.facts()));
    clearTimeout(this.later);
    if (!['measured', 'slow', 'back'].includes(event)) {
      tell();
      return;
    }
    // Good to know, but not worth cutting somebody off.
    const said = this.speech();
    const wait = () => {
      if (this.speech() !== said || this.focus() !== null) {
        return;
      }
      if (this.talking()) {
        this.later = setTimeout(wait, PAUSE_MS);
      } else {
        tell();
      }
    };
    this.later = setTimeout(wait, PAUSE_MS);
  }

  private say(speech: Speech): void {
    clearInterval(this.typing);
    this.heard.set(null);
    this.speech.set(speech);
    this.letters.set(this.calm ? speech.text.length : 0);
    if (this.aloud()) {
      this.voice.speak(speech.text);
    }
    if (!this.calm) {
      this.typing = setInterval(() => {
        this.letters.update((letters) => letters + 1);
        if (!this.talking()) {
          clearInterval(this.typing);
        }
      }, LETTER_MS);
    }
  }
}

/** The name of a subject, to show what the network heard. */
function subject(intent: string): string {
  const names: Record<string, string> = {
    hello: 'cumprimento',
    'how-are-you': 'como eu estou',
    'who-are-you': 'quem sou eu',
    'how-you-work': 'como eu funciono',
    'what-can-you-do': 'o que dá para fazer',
    thanks: 'agradecimento',
    compliment: 'elogio',
    bye: 'despedida',
    joke: 'piada',
    'next-word': 'como a IA escreve',
    token: 'token',
    attention: 'atenção',
    weights: 'o que fica na memória',
    training: 'treino',
    nonsense: 'texto sem sentido',
    size: 'tamanho da IA',
    real: 'o que é real',
    temperature: 'temperatura',
    speed: 'velocidade',
    accuracy: 'acerto',
    energy: 'energia',
    author: 'quem fez',
    technology: 'como foi feito',
    code: 'código',
    privacy: 'privacidade',
    restore: 'remontar',
    explode: 'abrir a placa',
    assemble: 'fechar a placa',
    'lights-off': 'apagar a luz',
    'lights-on': 'acender a luz',
    tour: 'visita guiada',
    photo: 'foto',
  };
  const [verb, part] = intent.split('-');
  return (
    names[intent] ??
    `${verb === 'remove' ? 'arrancar' : 'explicar'} ${partName(
      (part === 'memory' ? 'memory-0' : part) as Place,
    )
      .replace(/ 1$/, '')
      .toLowerCase()}`
  );
}
