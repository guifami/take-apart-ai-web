import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { END } from '../domain/storyteller';
import { plain } from '../domain/story';
import { cleanUp, prepare, running, source } from '../testing/bench';
import { Workbench } from './workbench';

/** Some tests live many seconds of the card, with the real network writing. */
const PATIENCE = { timeout: 30_000 };

describe('Workbench', PATIENCE, () => {
  let bench: Workbench;
  let heard: string[];
  const story = () => plain(bench.words().map(({ text }) => text));
  const wait = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);

  beforeEach(async () => {
    prepare();
    bench = await running();
    heard = [];
    bench.events.subscribe((event) => heard.push(event));
  });

  afterEach(cleanUp);

  it('starts a story and grades the network', () => {
    expect(bench.status()).toBe('ready');
    expect(story()).toBe('Era uma vez');
    expect(bench.options()).toHaveLength(5);
    expect(bench.accuracy()).toBeGreaterThan(0.7);
    expect(bench.networks!.storyteller.parameters).toBe(115_584);
  });

  it('writes by itself, until the story ends and another one starts', async () => {
    await wait(3);
    expect(bench.words().length).toBeGreaterThan(8);

    for (let i = 0; i < 60 && !bench.finished(); i++) {
      await wait(1);
    }
    expect(bench.finished()).toBe(true);
    expect(bench.options()).toEqual([]);

    await wait(5);
    expect(bench.finished()).toBe(false);
    expect(bench.words().length).toBeLessThan(10);
  });

  it('waits when the visitor chooses the words', async () => {
    const { id, word } = bench.options()[1];

    bench.choose(id);
    await wait(5);

    expect(story()).toBe(`Era uma vez ${word}`);
    expect(bench.writing()).toBe(false);

    bench.letItWrite();
    await wait(2);
    expect(bench.words().length).toBeGreaterThan(5);
  });

  it('starts another story when the visitor ended the last one', () => {
    bench.choose(END);
    expect(bench.finished()).toBe(true);

    bench.letItWrite();

    expect(bench.finished()).toBe(false);
    expect(story()).toBe('Era uma vez');
  });

  it('ends the story when it no longer fits in what the network can see', () => {
    const { id } = bench.options()[0];

    for (let i = 0; i < 80 && !bench.finished(); i++) {
      bench.choose(id);
    }

    expect(bench.finished()).toBe(true);
    expect(bench.words()).toHaveLength(71);
  });

  it('gets worse without a memory, and as good as before when it comes back', async () => {
    const before = bench.accuracy()!;

    bench.pull('memory-3');
    expect(bench.accuracy()).toBeNull();
    await wait(0.1);

    expect(bench.accuracy()).toBeLessThan(before);
    expect(bench.memoriesOut()).toBe(1);
    expect(heard).toEqual(['measured']);

    bench.restore('memory-3');
    await wait(0.1);
    expect(bench.accuracy()).toBe(before);
    expect(heard).toEqual(['measured', 'whole']);
  });

  it('slows down without the fans and stops without the heatsink', async () => {
    bench.pull('fans');
    await wait(10);
    expect(bench.health().clock).toBeLessThan(0.9);

    bench.pull('heatsink');
    await wait(6);
    expect(bench.running()).toBe(false);
    expect(bench.fever()).toBeGreaterThan(0.3);

    bench.restoreAll();
    await wait(12);
    expect(bench.running()).toBe(true);
    expect(heard).toEqual(['slow', 'tripped', 'whole', 'back']);
  });

  it('stays whole only when every part is back', () => {
    bench.pull('shroud');
    bench.pull('cable');

    bench.restore('shroud');
    expect(heard).toEqual([]);

    bench.restore('cable');
    expect(heard).toEqual(['whole']);
  });

  it('turns attention heads off and on', () => {
    bench.toggleHead(2);
    expect(bench.silenced()).toEqual(new Set([2]));
    expect(bench.attention()[2].every((look) => look === 0)).toBe(true);

    bench.toggleHead(2);
    expect(bench.silenced().size).toBe(0);
    expect(heard).toEqual([]);

    for (let head = 0; head < 8; head++) {
      bench.toggleHead(head);
    }
    expect(heard).toEqual(['silent']);

    bench.restoreAll();
    expect(bench.silenced().size).toBe(0);
    expect(heard).toEqual(['silent']);
  });

  it('can try again when the networks do not arrive', async () => {
    source.load.mockRejectedValueOnce(new Error('offline'));
    await bench.load();
    expect(bench.status()).toBe('failed');

    await bench.load();
    expect(bench.status()).toBe('ready');
  });

  it('is empty before the networks arrive', () => {
    TestBed.resetTestingModule();
    prepare();
    const early = TestBed.inject(Workbench);

    expect(early.status()).toBe('loading');
    expect(early.words()).toEqual([]);
    expect(early.options()).toEqual([]);
    expect(early.attention()).toEqual([]);
    expect(early.networks).toBeNull();
  });
});
