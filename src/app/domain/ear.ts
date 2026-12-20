import { Tensor, read, softmax } from './weights';

export interface EarFile {
  buckets: number;
  width: number;
  intents: readonly string[];
  /** How many phrases it read to learn. */
  phrases: number;
  /** The result with phrases that it had never read. */
  exam: { right: number; total: number };
  tensors: readonly Tensor[];
}

export interface Heard {
  intent: string;
  /** From 0 to 1. */
  certainty: number;
}

/** The network that tells Pino what a question is about. It does not write anything. */
export class Ear {
  constructor(
    readonly file: EarFile,
    private readonly numbers: Float32Array,
  ) {}

  get parameters(): number {
    return this.numbers.length;
  }

  hear(text: string): Heard {
    const { width, intents, tensors } = this.file;
    const pieces = features(text, this.file.buckets);
    const [table, weight, bias] = ['table', 'weight', 'bias'].map((name) =>
      read(tensors, this.numbers, name),
    );
    const sum = new Float32Array(width);
    for (const piece of pieces) {
      for (let i = 0; i < width; i++) {
        sum[i] += table[piece * width + i] / pieces.length;
      }
    }
    const scores = bias.map((start, intent) =>
      sum.reduce((total, value, i) => total + value * weight[intent * width + i], start),
    );
    const odds = softmax(scores);
    const best = odds.indexOf(odds.reduce((a, b) => Math.max(a, b)));
    return { intent: intents[best], certainty: odds[best] };
  }
}

/**
 * Cuts a phrase into words, pairs of words and groups of three letters, and gives a number to each
 * piece. The groups of letters are what makes it understand words with typos.
 */
export function features(text: string, buckets: number): number[] {
  const words =
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[^\x00-\x7f]/g, '')
      .match(/[a-z0-9]+/g) ?? [];
  const pieces = [
    ...words.map((word) => `w:${word}`),
    ...words.slice(1).map((word, i) => `p:${words[i]} ${word}`),
    ...words.flatMap((word) => {
      const framed = `<${word}>`;
      return Array.from({ length: framed.length - 2 }, (_, i) => framed.slice(i, i + 3));
    }),
  ];
  return pieces.length ? pieces.map((piece) => hash(piece) % buckets) : [0];
}

/** FNV-1a, the same on the side that trains, in Python. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return value;
}
