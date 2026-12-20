import { storyteller } from '../testing/models';
import { END } from './storyteller';
import { draw, grade, nextWord, opening, plain, typeset } from './story';

const WHOLE = { memories: new Set<number>(), heads: new Set<number>() };

describe('story', () => {
  it('opens like every story', () => {
    const words = opening(storyteller).map((id) => storyteller.file.vocabulary[id]);

    expect(words.slice(1)).toEqual(['era', 'uma', 'vez']);
  });

  it('offers the five most likely words, the best first', () => {
    const { options, odds } = nextWord(storyteller, opening(storyteller), WHOLE);

    expect(
      options
        .slice(0, 2)
        .map((o) => o.word)
        .sort(),
    ).toEqual(['um', 'uma']);
    expect(options).toHaveLength(5);
    expect(options.map((o) => o.chance)).toEqual(
      options.map((o) => o.chance).sort((a, b) => b - a),
    );
    expect(odds.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4);
  });

  it('knows when a story is over', () => {
    const ids = [END, ...storyteller.encode(storyteller.file.exam[0])];

    expect(nextWord(storyteller, ids, WHOLE).options[0]).toMatchObject({
      id: END,
      word: 'encerrar',
    });
  });

  it('draws the words in proportion to their chances', () => {
    const odds = new Float32Array([0.1, 0.6, 0.3]);

    expect([0.05, 0.1001, 0.69, 0.75].map((random) => draw(odds, random))).toEqual([0, 1, 1, 2]);
    expect(draw(new Float32Array([0.2, 0.2]), 0.99)).toBe(END);
  });

  it('guesses most words of stories that it never read, and fewer without memories', () => {
    const score = (memories: number[]) => {
      const marks = storyteller.file.exam
        .slice(0, 8)
        .map((story) => grade(storyteller, story, { ...WHOLE, memories: new Set(memories) }));
      const sum = (key: 'right' | 'total') => marks.reduce((total, mark) => total + mark[key], 0);
      return sum('right') / sum('total');
    };

    expect(score([])).toBeGreaterThan(0.72);
    expect(score([0])).toBeLessThan(score([]));
    expect(score([0, 3])).toBeLessThan(0.5);
  });

  it('writes with capitals and glued punctuation', () => {
    const words = 'era uma vez . ela disse : foi bom , gata !'.split(' ');

    expect(plain(words)).toBe('Era uma vez. Ela disse: Foi bom, gata!');
    expect(typeset(words)[3]).toEqual({ text: '.', index: 3, glued: true });
  });
});
