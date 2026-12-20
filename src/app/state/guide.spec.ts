import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { cleanUp, prepare, running, voice } from '../testing/bench';
import { Guide } from './guide';
import { Workbench } from './workbench';

/** Some tests live many seconds of the card, with the real network writing. */
const PATIENCE = { timeout: 30_000 };

describe('Guide', PATIENCE, () => {
  let bench: Workbench;
  let guide: Guide;
  const labels = () => guide.choices().map(({ label }) => label);
  const press = (label: string) =>
    guide.carryOut(guide.choices().find((choice) => choice.label === label)!.deed);
  const wait = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);

  beforeEach(async () => {
    prepare();
    bench = await running();
    guide = TestBed.inject(Guide);
  });

  afterEach(cleanUp);

  it('introduces itself', () => {
    expect(guide.text()).toContain('eu sou o Pino');
    expect(guide.typed()).toBe(guide.text());
    expect(labels()).toEqual(['Arrancar uma memória', 'Conhecer as peças']);
    expect(guide.mood()).toBe('happy');
  });

  it('types letter by letter for who likes movement', async () => {
    cleanUp();
    prepare({ calm: false });
    guide = TestBed.inject(Guide);

    expect(guide.talking()).toBe(true);
    expect(guide.mood()).toBe('happy');
    await wait(0.1);
    expect(guide.typed()).toBe('Oi, ');
    await wait(10);
    expect(guide.talking()).toBe(false);
  });

  it('explains a part, takes it out and puts it back', () => {
    guide.visit('memory-3');
    expect(guide.focus()).toBe('memory-3');
    expect(guide.text()).toMatch(/palavras como “.+”, “.+” e “.+”/);
    expect(guide.mood()).toBe('curious');
    expect(labels()).toEqual(['Arrancar', 'Voltar']);

    press('Arrancar');
    expect(bench.removed()).toEqual(new Set(['memory-3']));
    expect(guide.focus()).toBeNull();
    expect(guide.text()).toContain('Um oitavo');

    guide.visit('memory-3');
    press('Pôr de volta');
    expect(bench.removed().size).toBe(0);
    expect(guide.text()).toContain('Tudo no lugar');
  });

  it('only offers to leave the board, which cannot be taken out', () => {
    guide.visit('board');

    expect(labels()).toEqual(['Voltar']);
  });

  it('comments on a part that returns while others are still out', () => {
    guide.pull('shroud');
    guide.pull('cable');

    guide.restore('cable');

    expect(guide.text()).toBe('Cabo de energia de volta ao lugar.');
  });

  it('goes back when somebody clicks on nothing', () => {
    const before = guide.text();
    guide.visit(null);
    expect(guide.text()).toBe(before);

    guide.visit('chip');
    guide.visit(null);

    expect(guide.focus()).toBeNull();
    expect(guide.text()).toContain('Escolha outra peça');
  });

  it('takes any other memory when the one it offered is already out', () => {
    guide.pull('memory-3');
    guide.pull('memory-3');
    expect(bench.memoriesOut()).toBe(2);

    for (let i = 0; i < 10; i++) {
      guide.pull('memory-0');
    }
    expect(bench.memoriesOut()).toBe(8);

    guide.pull('chip');
    guide.pull('chip');
    expect(bench.removed().size).toBe(9);
  });

  it('guides a visit from the board to what is real', () => {
    press('Conhecer as peças');
    expect(guide.stop()).toBe(0);
    expect(guide.focus()).toBe('board');

    const seen = [guide.focus()];
    while (labels()[0] === 'Próxima') {
      press('Próxima');
      seen.push(guide.focus());
    }

    expect(seen).toEqual(['board', 'fans', 'heatsink', 'memory-6', 'chip', 'power', null, null]);
    expect(labels()).toEqual(['Arrancar uma memória', 'Só olhar']);
    press('Só olhar');
    expect(guide.stop()).toBeNull();
  });

  describe('asked in writing', () => {
    it('answers and tells what it understood', () => {
      guide.ask('como a ia foi treinada?');

      expect(guide.text()).toContain('60.000 historinhas');
      expect(guide.heard()).toMatch(/^Entendi: treino \(\d+% de certeza\)$/);
    });

    it('does what it is told', () => {
      guide.ask('arranca o dissipador');
      expect(bench.removed()).toEqual(new Set(['heatsink']));
      expect(guide.heard()).toContain('arrancar dissipador');

      guide.ask('o que é a memória?');
      expect(guide.focus()).toBe('memory-0');
      expect(guide.heard()).toContain('explicar memória');

      guide.ask('apaga a luz');
      expect(guide.dark()).toBe(true);
      expect(guide.text()).toContain('pontinhos');

      guide.ask('separa as peças');
      expect(guide.open()).toBe(1);
      guide.ask('fecha a placa');
      expect(guide.open()).toBe(0);

      guide.ask('põe tudo de volta');
      expect(bench.removed().size).toBe(0);
    });

    it('admits that it does not know', () => {
      guide.visit('chip');

      guide.ask('qual a capital da frança');

      expect(guide.focus()).toBeNull();
      expect(guide.text()).toContain('Essa eu não sei');
      expect(guide.heard()).toBe('Não reconheci o assunto');
    });

    it('ignores an empty question', () => {
      const before = guide.text();

      guide.ask('   ');

      expect(guide.text()).toBe(before);
    });
  });

  it('leaves to the page what only the page can do', () => {
    const wishes: string[] = [];
    guide.wishes.subscribe((wish) => wishes.push(wish));

    guide.carryOut({ kind: 'share' });
    guide.carryOut({ kind: 'code' });

    expect(wishes).toEqual(['share', 'code']);
  });

  it('laughs when it is touched', () => {
    guide.poke();

    expect(guide.text()).toBe('Opa! Cuidado com a minha antena.');
  });

  it('speaks aloud only when asked', () => {
    guide.visit('chip');
    expect(voice.speak).not.toHaveBeenCalled();

    guide.toggleVoice();
    expect(voice.speak).toHaveBeenLastCalledWith(guide.text());
    guide.visit('fans');
    expect(voice.speak).toHaveBeenLastCalledWith(guide.text());

    guide.toggleVoice();
    expect(voice.hush).toHaveBeenCalledOnce();
  });

  describe('when things happen by themselves', () => {
    it('waits a little before telling the result of the exam', async () => {
      guide.pull('memory-3');
      await wait(0.2);
      expect(guide.text()).toContain('Um oitavo');

      await wait(3);
      expect(guide.text()).toMatch(/agora acerta \d+% das palavras/);
    });

    it('does not interrupt somebody who went on to another subject', async () => {
      guide.pull('memory-3');
      await wait(0.2);

      guide.visit('chip');
      await wait(5);

      expect(guide.text()).toContain('cabeça de atenção');
    });

    it('waits for the end of its own sentence', async () => {
      cleanUp();
      prepare({ calm: false });
      bench = await running();
      guide = TestBed.inject(Guide);

      guide.pull('memory-3');
      await wait(1.8);
      expect(guide.text()).toContain('Um oitavo');

      await wait(3);
      expect(guide.text()).toContain('Medi de novo');
    });

    it('tells at once that the card turned itself off', async () => {
      guide.pull('heatsink');
      await wait(6);

      expect(guide.text()).toContain('Desligou no meio da frase');
      expect(guide.mood()).toBe('asleep');
    });
  });

  it('shows on the face how the card is', async () => {
    guide.pull('memory-1');
    guide.pull('memory-2');
    expect(guide.mood()).toBe('sad');

    guide.carryOut({ kind: 'restore-all' });
    guide.pull('fans');
    await wait(14);
    expect(guide.mood()).toBe('alarmed');
  });

  it('has nothing to count before the networks arrive', () => {
    cleanUp();
    prepare();
    guide = TestBed.inject(Guide);

    guide.ask('oi');

    expect(guide.facts()).toMatchObject({ parameters: '0', words: '0', accuracy: '—' });
    expect(guide.facts().wordsIn(0)).toBe('');
    expect(guide.text()).toContain('eu sou o Pino');
  });
});
