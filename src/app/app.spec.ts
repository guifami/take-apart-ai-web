import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { App } from './app';
import { REPOSITORY } from './state/guide';
import {
  cleanUp,
  events,
  prepare,
  resized,
  scene,
  sharing,
  source,
  theater,
} from './testing/bench';

/** Some tests live many seconds of the card, with the real network writing. */
const PATIENCE = { timeout: 30_000 };

describe('App', PATIENCE, () => {
  let fixture: ComponentFixture<App>;
  const page = () => fixture.nativeElement as HTMLElement;
  const all = (selector: string) => [...page().querySelectorAll<HTMLElement>(selector)];
  const button = (text: string) =>
    all('button').find(
      (b) => b.textContent!.trim() === text || b.getAttribute('aria-label') === text,
    ) as HTMLButtonElement;
  const settle = async (seconds = 0.1) => {
    await vi.advanceTimersByTimeAsync(seconds * 1000);
    fixture.detectChanges();
  };
  const click = async (text: string) => {
    button(text).click();
    await settle();
  };
  const bubble = () => page().querySelector('.said')!.textContent!.trim();
  const state = () => scene.update.mock.lastCall![0];

  const start = async () => {
    fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await settle();
  };

  beforeEach(() => prepare());
  afterEach(cleanUp);

  it('shows the running card, the story and what the network may write next', async () => {
    await start();

    expect(page().querySelector('h1')!.textContent).toBe('Desmonte uma IA');
    expect(page().querySelector('.story')!.textContent).toContain('Era uma vez');
    expect(all('.options button')).toHaveLength(5);
    expect(page().querySelector('canvas')!.classList).toContain('raised');
    expect(all('dd').map((d) => d.textContent!.trim().replace(/\s+/g, ' '))).toEqual([
      expect.stringMatching(/^\d\d °C$/),
      '3.4 palavras/s',
      expect.stringMatching(/^\d\d%$/),
    ]);
  });

  it('takes parts out from the list, and everything comes back', async () => {
    await start();

    await click('Arrancar Memória 4');
    await click('Arrancar Cabo de energia');

    expect(state().removed).toEqual(new Set(['memory-3', 'cable']));
    expect(state()).toMatchObject({ clock: 0, wind: 0 });
    expect(page().querySelector('.next')!.textContent).toContain('Sem energia');
    expect(page().querySelector('dl')!.textContent).toContain('parada');

    await click('Devolver Cabo de energia');
    await click('Arrancar Chip');
    expect(page().querySelector('.next')!.textContent).toContain('Sem chip');

    await click('Devolver Chip');
    await click('Arrancar Dissipador');
    await settle(6);
    expect(page().querySelector('.next')!.textContent).toContain('Quente demais');

    await click('Pôr tudo de volta');
    expect(state().removed.size).toBe(0);
  });

  it('shows the attention heads next to the chip', async () => {
    await start();

    await click('Chip');
    expect(state().focus).toBe('chip');
    const third = button('Desligar a cabeça 3');
    third.dispatchEvent(new Event('pointerenter'));
    await settle();
    expect(page().querySelector('.story span')!.getAttribute('style')).toContain('--mark');
    third.dispatchEvent(new Event('pointerleave'));
    third.dispatchEvent(new Event('focus'));
    third.dispatchEvent(new Event('blur'));

    third.click();
    await settle();

    expect(third.getAttribute('aria-pressed')).toBe('true');
    expect(state().heads[2]).toBe(0);
    expect(state().heads[3]).toBeGreaterThan(0);
  });

  it('lets the visitor write the story with the words of the network', async () => {
    await start();

    const second = all('.options button')[1];
    const word = second.firstChild!.textContent!.trim();
    second.click();
    await settle(3);
    expect(page().querySelector('.story')!.textContent!.trim()).toBe(`Era uma vez ${word}`);

    await click('Deixar a IA escolher');
    await click('Quero escolher as palavras');
    expect(button('Deixar a IA escolher')).toBeTruthy();
  });

  it('tells when the story is over', async () => {
    await start();

    for (let i = 0; i < 80 && !page().textContent!.includes('Fim da história'); i++) {
      await settle(1);
    }

    expect(page().textContent).toContain('Fim da história');
    await click('Quero escolher as palavras');
    await click('Começar outra história');
    expect(all('.options button')).toHaveLength(5);
  });

  it('answers questions in the bubble', async () => {
    await start();
    const input = page().querySelector('input')!;

    input.value = 'o que é um token';
    page()
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();

    expect(bubble()).toContain('pedaço de texto');
    expect(page().querySelector('.heard')!.textContent).toContain('Entendi: token');
    expect(input.value).toBe('');

    await click('Ouvir o Pino');
    expect(button('Calar o Pino')).toBeTruthy();
  });

  it('follows what happens on the stage', async () => {
    await start();

    events().pick('fans');
    await settle();
    expect(bubble()).toContain('ventoinhas');

    events().pull('fans');
    await settle();
    expect(state()).toMatchObject({ wind: 0, focus: null });

    events().poke();
    await settle();
    expect(bubble()).toBe('Opa! Cuidado com a minha antena.');
  });

  it('opens the card and turns the lights off', async () => {
    await start();

    await click('Separar as peças');
    await click('Apagar a luz');
    expect(state()).toMatchObject({ open: 1, dark: true });
    expect(page().classList).toContain('dark');

    await click('Juntar as peças');
    await click('Acender a luz');
    expect(state()).toMatchObject({ open: 0, dark: false });
  });

  it('keeps the card in the free part of the stage, on a computer and on a phone', async () => {
    await start();
    const box = { left: 800, right: 1000, top: 40, width: 200, height: 300 };
    page().querySelector('canvas')!.getBoundingClientRect = () =>
      ({ left: 0, right: 1000, top: 0 }) as DOMRect;
    page().querySelector('.perch')!.getBoundingClientRect = () => box as DOMRect;

    resized();
    expect(scene.setFrame).toHaveBeenLastCalledWith({
      left: 0,
      top: 50,
      right: 200,
      bottom: 0,
      perch: { x: 900, y: 190, height: 300 },
    });

    vi.stubGlobal('innerWidth', 390);
    resized();
    expect(scene.setFrame.mock.lastCall![0].right).toBe(100);
  });

  it('shares a picture with what the AI wrote', async () => {
    await start();

    await click('Compartilhar');
    expect(sharing.share.mock.lastCall![1]).toMatch(/^Olha o que ela escreveu: “Era uma vez/);

    await click('Arrancar Carcaça');
    await click('Compartilhar');
    expect(sharing.share.mock.lastCall![1]).toContain('Arranquei uma peça');

    await click('Arrancar Ventoinhas');
    await click('Compartilhar');
    expect(sharing.share.mock.lastCall![1]).toContain('Arranquei 2 peças');

    all('.more button')[0].click();
    await settle();
    expect(sharing.share).toHaveBeenCalledTimes(4);
  });

  it('does what Pino offers', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await start();
    const ask = async (question: string) => {
      const input = page().querySelector('input')!;
      input.value = question;
      page()
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
    };

    await ask('onde está o código');
    await click('Abrir o GitHub');
    expect(open).toHaveBeenCalledWith(REPOSITORY, '_blank', 'noopener');

    await ask('quero compartilhar');
    await click('Compartilhar foto');
    expect(sharing.share).toHaveBeenCalledOnce();
  });

  it('goes on without the 3D where the browser cannot draw it', async () => {
    theater.open.mockRejectedValueOnce(new Error('No WebGL'));
    await start();

    expect(page().textContent).toContain('não conseguiu desenhar a placa');
    await click('Arrancar Memória 1');
    expect(bubble()).toContain('Um oitavo');

    (fixture.componentInstance as unknown as { share(): Promise<void> }).share();
    expect(sharing.share).not.toHaveBeenCalled();
  });

  it('offers to try again when the networks do not arrive', async () => {
    source.load.mockRejectedValueOnce(new Error('offline'));
    await start();
    expect(page().textContent).toContain('Não consegui baixar a IA');

    await click('Tentar de novo');
    expect(page().querySelector('.story')).not.toBeNull();
  });

  it('closes the scene when it leaves', async () => {
    await start();

    fixture.destroy();

    expect(scene.dispose).toHaveBeenCalledOnce();
  });
});
