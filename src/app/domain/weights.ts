/** One matrix or vector of a network, inside the file with all the numbers. */
export interface Tensor {
  name: string;
  shape: readonly number[];
  start: number;
}

/** Turns numbers of 16 bits, which make the download half as big, into the ones JavaScript can multiply. */
export function fromHalf(bytes: ArrayBuffer): Float32Array {
  const half = new DataView(bytes);
  const numbers = new Float32Array(bytes.byteLength / 2);
  for (let i = 0; i < numbers.length; i++) {
    const bits = half.getUint16(i * 2, true);
    const sign = bits & 0x8000 ? -1 : 1;
    const exponent = (bits >> 10) & 0x1f;
    const fraction = bits & 0x3ff;
    numbers[i] = exponent
      ? sign * 2 ** (exponent - 15) * (1 + fraction / 1024)
      : sign * 2 ** -14 * (fraction / 1024);
  }
  return numbers;
}

export function read(
  tensors: readonly Tensor[],
  numbers: Float32Array,
  name: string,
): Float32Array {
  const tensor = tensors.find((t) => t.name === name);
  if (!tensor) {
    throw new Error(`The model has no ${name}`);
  }
  const size = tensor.shape.reduce((a, b) => a * b, 1);
  return numbers.subarray(tensor.start, tensor.start + size);
}

export function softmax(scores: Float32Array, heat = 1): Float32Array {
  const top = scores.reduce((a, b) => Math.max(a, b), -Infinity);
  const odds = scores.map((score) => Math.exp((score - top) / heat));
  const sum = odds.reduce((a, b) => a + b, 0);
  return odds.map((odd) => odd / sum);
}
