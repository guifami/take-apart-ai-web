import { fromHalf, read, softmax } from './weights';

describe('weights', () => {
  it('reads numbers of 16 bits, from the biggest to the ones close to zero', () => {
    const bits = new Uint16Array([0x3c00, 0xc000, 0x0000, 0x3555, 0x0001, 0x7bff]);

    const numbers = fromHalf(bits.buffer);

    expect([...numbers.slice(0, 3)]).toEqual([1, -2, 0]);
    expect(numbers[3]).toBeCloseTo(1 / 3, 3);
    expect(numbers[4]).toBeCloseTo(2 ** -24, 12);
    expect(numbers[5]).toBe(65504);
  });

  it('finds a matrix by its name', () => {
    const tensors = [
      { name: 'a', shape: [2], start: 0 },
      { name: 'b', shape: [1, 2], start: 2 },
    ];
    const numbers = new Float32Array([1, 2, 3, 4]);

    expect([...read(tensors, numbers, 'b')]).toEqual([3, 4]);
    expect(() => read(tensors, numbers, 'c')).toThrow('The model has no c');
  });

  it('turns scores into chances that add up to one', () => {
    const odds = softmax(new Float32Array([1000, 1000, 998]));
    const bolder = softmax(new Float32Array([1000, 1000, 998]), 4);

    expect(odds.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    expect(odds[0]).toBe(odds[1]);
    expect(bolder[2]).toBeGreaterThan(odds[2]);
  });
});
