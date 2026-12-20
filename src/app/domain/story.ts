import { Damage, END, Storyteller } from './storyteller';
import { softmax } from './weights';

/** Below 1, the network dares less and prefers the words it is more sure about. */
const DARING = 0.7;
const OPENING = 'era uma vez';

export interface Option {
  id: number;
  word: string;
  /** From 0 to 1. */
  chance: number;
}

export interface NextWord {
  /** The chance of every word of the vocabulary. */
  odds: Float32Array;
  options: Option[];
  attention: Float32Array[];
}

export const opening = (storyteller: Storyteller): number[] => [
  END,
  ...storyteller.encode(OPENING),
];

export function nextWord(
  storyteller: Storyteller,
  ids: readonly number[],
  damage: Damage,
): NextWord {
  const { vocabulary } = storyteller.file;
  const { scores, attention } = storyteller.think(ids, damage);
  const odds = softmax(scores.subarray((ids.length - 1) * vocabulary.length), DARING);
  const options = [...odds.keys()]
    .sort((a, b) => odds[b] - odds[a])
    .slice(0, 5)
    .map((id) => ({ id, word: id === END ? 'encerrar' : vocabulary[id], chance: odds[id] }));
  return { odds, options, attention };
}

/** Draws a word: the one with twice the chance comes out twice as often. */
export function draw(odds: Float32Array, random: number): number {
  let left = random;
  for (let id = 0; id < odds.length; id++) {
    left -= odds[id];
    if (left < 0) {
      return id;
    }
  }
  return END;
}

/** How many words of an unknown story the network guesses, and how many there are. */
export function grade(
  storyteller: Storyteller,
  story: string,
  damage: Damage,
): { right: number; total: number } {
  const size = storyteller.file.vocabulary.length;
  const words = storyteller.encode(story);
  const { scores } = storyteller.think([END, ...words.slice(0, -1)], damage);
  const right = words.filter((word, t) => {
    const row = scores.subarray(t * size, (t + 1) * size);
    return row.every((score) => score <= row[word]);
  }).length;
  return { right, total: words.length };
}

export interface Written {
  text: string;
  /** The position of the word in the story, to know which one the network looks at. */
  index: number;
  glued: boolean;
}

/** Puts capitals in the sentences and glues the punctuation. */
export function typeset(words: readonly string[]): Written[] {
  return words.map((word, index) => {
    const before = words[index - 1];
    const starts = before === undefined || before === '.' || before === ':';
    return {
      text: starts ? word.charAt(0).toUpperCase() + word.slice(1) : word,
      index,
      glued: /^[.,:!?]$/.test(word),
    };
  });
}

export const plain = (words: readonly string[]): string =>
  typeset(words).reduce(
    (text, { text: word, glued }) => text + (text && !glued ? ' ' : '') + word,
    '',
  );
