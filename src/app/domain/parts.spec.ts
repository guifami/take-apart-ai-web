import { MEMORIES, PARTS, isMemory, memoryIndex } from './parts';

describe('parts', () => {
  it('has eight memories among fourteen parts', () => {
    expect(PARTS).toHaveLength(14);
    expect(PARTS.filter(isMemory)).toEqual(MEMORIES);
    expect(MEMORIES.map(memoryIndex)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});
