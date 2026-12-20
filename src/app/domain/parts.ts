export const MEMORY_COUNT = 8;

export type MemoryId = `memory-${number}`;
export type PartId = 'shroud' | 'fans' | 'heatsink' | 'power' | 'chip' | 'cable' | MemoryId;
/** What can be looked at: every part, and the board that holds them. */
export type Place = PartId | 'board';

export const memoryId = (index: number): MemoryId => `memory-${index}`;

export const MEMORIES: readonly MemoryId[] = Array.from({ length: MEMORY_COUNT }, (_, i) =>
  memoryId(i),
);

export const PARTS: readonly PartId[] = [
  'shroud',
  'fans',
  'heatsink',
  'chip',
  ...MEMORIES,
  'power',
  'cable',
];

export const isMemory = (place: Place): place is MemoryId => place.startsWith('memory-');

/** The position of a memory, from 0 to 7. */
export const memoryIndex = (id: MemoryId): number => Number(id.slice('memory-'.length));
