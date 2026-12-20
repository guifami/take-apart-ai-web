/** Where everything sits on the board, in units of about 2.7 cm. The board lies flat and y points up. */
export const BOARD = { length: 10, depth: 4.4, thickness: 0.08 };
export const CHIP = { x: -0.6, z: 0, size: 2.1 };
export const FLOOR = -2.7;

/** The eight memories, around three sides of the chip. */
export const MEMORIES: readonly { x: number; z: number; turned: boolean }[] = [
  { x: -1.75, z: -1.62, turned: false },
  { x: -0.6, z: -1.62, turned: false },
  { x: 0.55, z: -1.62, turned: false },
  { x: -2.32, z: -0.5, turned: true },
  { x: -2.32, z: 0.55, turned: true },
  { x: -1.75, z: 1.62, turned: false },
  { x: -0.6, z: 1.62, turned: false },
  { x: 0.55, z: 1.62, turned: false },
];

/** The voltage regulators: one coil, two transistors and two capacitors for each phase. */
export const PHASES = [1.55, 3.35].flatMap((x) => [-1.35, -0.6, 0.15, 0.9].map((z) => ({ x, z })));

/** The same numbers on every visit, so that the card never changes. */
export function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
