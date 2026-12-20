import { MEMORY_COUNT } from './parts';
import { Tensor, read } from './weights';

export interface StorytellerFile {
  vocabulary: readonly string[];
  /** How many words it can look back at. */
  context: number;
  width: number;
  heads: number;
  layers: number;
  /** How many stories it read to learn. */
  stories: number;
  /** Stories that it never read, to measure how good it is. */
  exam: readonly string[];
  tensors: readonly Tensor[];
}

/** What the visitor took away from the network. */
export interface Damage {
  memories: ReadonlySet<number>;
  /** Attention heads, counted layer by layer. */
  heads: ReadonlySet<number>;
}

export interface Thought {
  /** One score for each word of the vocabulary, for each position of the text. */
  scores: Float32Array;
  /** For each head, how much the last word looks at each of the words before it. */
  attention: Float32Array[];
}

interface Layer {
  norm1: Norm;
  norm2: Norm;
  query: Float32Array;
  key: Float32Array;
  value: Float32Array;
  join: Float32Array;
  up: Float32Array;
  down: Float32Array;
}

interface Norm {
  scale: Float32Array;
  shift: Float32Array;
}

/** The word that starts and ends every story. */
export const END = 0;

/**
 * A small GPT, with nothing but loops. Its numbers are spread over the memories of the card the way
 * a real card does it: row after row, one for each memory. A missing memory leaves its rows at zero.
 */
export class Storyteller {
  private readonly cache = new Map<string, Float32Array>();

  constructor(
    readonly file: StorytellerFile,
    private readonly numbers: Float32Array,
  ) {}

  get parameters(): number {
    return this.numbers.length;
  }

  encode(text: string): number[] {
    return text.split(' ').map((word) => {
      const id = this.file.vocabulary.indexOf(word);
      if (id < 0) {
        throw new Error(`The network does not know the word ${word}`);
      }
      return id;
    });
  }

  /** The words whose meaning is kept in one memory. */
  wordsIn(memory: number): string[] {
    return this.file.vocabulary.filter((_, id) => id !== END && id % MEMORY_COUNT === memory);
  }

  think(ids: readonly number[], damage: Damage): Thought {
    const { width, heads, layers, vocabulary } = this.file;
    const numbers = this.without(damage.memories);
    const get = (name: string) => read(this.file.tensors, numbers, name);
    const length = ids.length;
    const words = get('words.weight');
    const places = get('places.weight');

    const x = new Float32Array(length * width);
    ids.forEach((id, t) => {
      for (let i = 0; i < width; i++) {
        x[t * width + i] = words[id * width + i] + places[t * width + i];
      }
    });

    const attention: Float32Array[] = [];
    for (let l = 0; l < layers; l++) {
      const layer = this.layer(get, l);
      const silent = (head: number) => damage.heads.has(l * heads + head);
      attention.push(...attend(x, layer, width, heads, silent));
      multiplyAndKeep(x, layer, width);
    }

    const last = normalize(x, { scale: get('norm.weight'), shift: get('norm.bias') }, width);
    return { scores: multiply(last, words, width, vocabulary.length), attention };
  }

  private layer(get: (name: string) => Float32Array, index: number): Layer {
    const from = (name: string) => get(`blocks.${index}.${name}.weight`);
    const norm = (name: string): Norm => ({
      scale: from(name),
      shift: get(`blocks.${index}.${name}.bias`),
    });
    return {
      norm1: norm('norm1'),
      norm2: norm('norm2'),
      query: from('query'),
      key: from('key'),
      value: from('value'),
      join: from('join'),
      up: from('up'),
      down: from('down'),
    };
  }

  private without(memories: ReadonlySet<number>): Float32Array {
    const name = [...memories].sort().join();
    const known = this.cache.get(name);
    if (known) {
      return known;
    }
    const numbers = this.numbers.slice();
    for (const { shape, start } of this.file.tensors) {
      const [rows, columns] = shape;
      // The short vectors stay inside the chip. Only the matrices are in the memories.
      for (let row = 0; columns && row < rows; row++) {
        if (memories.has(row % MEMORY_COUNT)) {
          numbers.fill(0, start + row * columns, start + (row + 1) * columns);
        }
      }
    }
    this.cache.clear();
    this.cache.set(name, numbers);
    return numbers;
  }
}

function normalize(x: Float32Array, { scale, shift }: Norm, width: number): Float32Array {
  const out = new Float32Array(x.length);
  for (let start = 0; start < x.length; start += width) {
    let mean = 0;
    for (let i = 0; i < width; i++) {
      mean += x[start + i] / width;
    }
    let spread = 0;
    for (let i = 0; i < width; i++) {
      spread += (x[start + i] - mean) ** 2 / width;
    }
    const size = Math.sqrt(spread + 1e-5);
    for (let i = 0; i < width; i++) {
      out[start + i] = ((x[start + i] - mean) / size) * scale[i] + shift[i];
    }
  }
  return out;
}

/** Multiplies each vector of x by a matrix. This is the calculation that a graphics card exists for. */
function multiply(x: Float32Array, matrix: Float32Array, from: number, to: number): Float32Array {
  const length = x.length / from;
  const out = new Float32Array(length * to);
  for (let t = 0; t < length; t++) {
    for (let row = 0; row < to; row++) {
      let sum = 0;
      for (let i = 0; i < from; i++) {
        sum += matrix[row * from + i] * x[t * from + i];
      }
      out[t * to + row] = sum;
    }
  }
  return out;
}

/** Each word looks at the ones before it and brings what matters. */
function attend(
  x: Float32Array,
  layer: Layer,
  width: number,
  heads: number,
  silent: (head: number) => boolean,
): Float32Array[] {
  const length = x.length / width;
  const size = width / heads;
  const normal = normalize(x, layer.norm1, width);
  const query = multiply(normal, layer.query, width, width);
  const key = multiply(normal, layer.key, width, width);
  const value = multiply(normal, layer.value, width, width);
  const mixed = new Float32Array(x.length);
  const looks: Float32Array[] = [];

  for (let head = 0; head < heads; head++) {
    let weights = new Float32Array(length);
    for (let t = 0; t < length && !silent(head); t++) {
      weights = new Float32Array(length);
      let top = -Infinity;
      for (let s = 0; s <= t; s++) {
        let score = 0;
        for (let i = head * size; i < (head + 1) * size; i++) {
          score += query[t * width + i] * key[s * width + i];
        }
        weights[s] = score / Math.sqrt(size);
        top = Math.max(top, weights[s]);
      }
      let sum = 0;
      for (let s = 0; s <= t; s++) {
        weights[s] = Math.exp(weights[s] - top);
        sum += weights[s];
      }
      for (let s = 0; s <= t; s++) {
        weights[s] /= sum;
        for (let i = head * size; i < (head + 1) * size; i++) {
          mixed[t * width + i] += weights[s] * value[s * width + i];
        }
      }
    }
    looks.push(weights);
  }
  add(x, multiply(mixed, layer.join, width, width));
  return looks;
}

/** The second half of a layer: widens each vector, throws the negatives away and narrows it again. */
function multiplyAndKeep(x: Float32Array, layer: Layer, width: number): void {
  const wide = multiply(normalize(x, layer.norm2, width), layer.up, width, width * 4);
  add(
    x,
    multiply(
      wide.map((v) => Math.max(0, v)),
      layer.down,
      width * 4,
      width,
    ),
  );
}

function add(x: Float32Array, more: Float32Array): void {
  for (let i = 0; i < x.length; i++) {
    x[i] += more[i];
  }
}
