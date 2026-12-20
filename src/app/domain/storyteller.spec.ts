import { storyteller } from '../testing/models';
import reference from '../testing/reference.json';
import { END } from './storyteller';

const WHOLE = { memories: new Set<number>(), heads: new Set<number>() };

const difference = (a: ArrayLike<number>, b: ArrayLike<number>): number =>
  Array.from(a).reduce((worst, value, i) => Math.max(worst, Math.abs(value - b[i])), 0);

describe('Storyteller', () => {
  const ids = [END, ...storyteller.encode(reference.prompt)];
  const size = storyteller.file.vocabulary.length;
  const last = (scores: Float32Array) => scores.subarray(scores.length - size);

  it('calculates the same as the version that was trained in Python', () => {
    const { scores, attention } = storyteller.think(ids, WHOLE);

    expect(difference(last(scores), reference.logits)).toBeLessThan(0.001);
    expect(attention).toHaveLength(8);
    expect(difference(attention[0], reference.attention[0][0])).toBeLessThan(0.0001);
    expect(difference(attention[7], reference.attention[1][3])).toBeLessThan(0.0001);
  });

  it('calculates the same without one of the memories', () => {
    const { scores } = storyteller.think(ids, { ...WHOLE, memories: new Set([3]) });

    expect(difference(last(scores), reference.withoutChip3)).toBeLessThan(0.001);
  });

  it('gets back to what it was when the memory comes back', () => {
    storyteller.think(ids, { ...WHOLE, memories: new Set([1, 2]) });

    const { scores } = storyteller.think(ids, WHOLE);

    expect(difference(last(scores), reference.logits)).toBeLessThan(0.001);
  });

  it('thinks differently with a silent attention head, which looks at nothing', () => {
    const { scores, attention } = storyteller.think(ids, { ...WHOLE, heads: new Set([5]) });

    expect(difference(last(scores), reference.logits)).toBeGreaterThan(0.01);
    expect(attention[5].every((look) => look === 0)).toBe(true);
    expect(attention[4].some((look) => look > 0)).toBe(true);
  });

  it('keeps every word in exactly one memory', () => {
    const words = Array.from({ length: 8 }, (_, memory) => storyteller.wordsIn(memory)).flat();

    expect(new Set(words).size).toBe(size - 1);
    expect(words).toHaveLength(size - 1);
  });

  it('refuses a word that it never learned', () => {
    expect(() => storyteller.encode('era um dragão elétrico')).toThrow('elétrico');
  });

  it('tells how many numbers it has', () => {
    expect(storyteller.parameters).toBe(115_584);
  });
});
