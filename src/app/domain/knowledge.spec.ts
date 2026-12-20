import { trainedEar } from '../testing/models';
import { Facts, about, answer, happened, lost, order, partName, pulled, tour } from './knowledge';
import { PARTS, Place } from './parts';

const facts: Facts = {
  parameters: '115.584',
  words: '187',
  stories: '60.000',
  phrases: '2.038',
  earParameters: '67.120',
  earGrade: '91%',
  temperature: '71 °C',
  watts: '320',
  accuracy: '80%',
  wordsIn: (memory) => `“palavra ${memory}”`,
};
const PLACES: Place[] = [...PARTS, 'board'];

describe('knowledge of Pino', () => {
  it('names and explains every part', () => {
    const names = PLACES.map(partName);
    const texts = PLACES.map((place) => about(place, facts).text);

    expect(new Set(names).size).toBe(PLACES.length);
    expect(texts.every((text) => text.length > 60)).toBe(true);
    expect(partName('memory-2')).toBe('Memória 3');
    expect(about('memory-2', facts).text).toContain('“palavra 2”');
    expect(about('cable', facts).text).toContain('320 watts');
  });

  it('comments on every part that leaves and offers to put it back', () => {
    for (const part of PARTS) {
      expect(pulled(part, 1).choices[0].deed).toEqual({ kind: 'restore', part });
    }
  });

  it('gets sadder as the memories leave', () => {
    expect(pulled('memory-1', 1).mood).toBe('alarmed');
    expect(pulled('memory-1', 3).text).toContain('3 memórias');
    expect(pulled('memory-1', 8).text).toContain('Sem memória nenhuma');
  });

  it('has an answer for every subject that the network knows', () => {
    const unanswered = trainedEar.file.intents.filter(
      (intent) =>
        intent !== 'unknown' && !order(intent, PARTS) && answer(intent, facts).text === lost().text,
    );

    expect(unanswered).toEqual([]);
    expect(answer('something else', facts)).toEqual(lost());
  });

  it('fits in the bubble', () => {
    const texts = [
      ...trainedEar.file.intents.map((intent) => answer(intent, facts).text),
      ...PLACES.map((place) => about(place, facts).text),
      ...tour(facts).map(({ text }) => text),
    ];

    expect(Math.max(...texts.map((text) => text.length))).toBeLessThan(250);
  });

  it('turns requests into deeds', () => {
    expect(order('explain-fans', PARTS)).toEqual({ kind: 'look', place: 'fans' });
    expect(order('remove-fans', PARTS)).toEqual({ kind: 'pull', part: 'fans' });
    expect(order('explain-board', PARTS)).toEqual({ kind: 'look', place: 'board' });
    expect(order('lights-off', PARTS)).toEqual({ kind: 'lights', on: false });
    expect(order('joke', PARTS)).toBeNull();
  });

  it('understands "the memory" as the first one that is still there', () => {
    expect(order('remove-memory', ['chip', 'memory-5'])).toEqual({
      kind: 'pull',
      part: 'memory-5',
    });
    expect(order('explain-memory', ['chip'])).toEqual({ kind: 'look', place: 'memory-0' });
  });

  it('tells what happens by itself', () => {
    expect(happened('measured', facts).text).toContain('80%');
    expect(happened('tripped', facts).choices[0].deed).toEqual({
      kind: 'restore',
      part: 'heatsink',
    });
  });

  it('says in the visit what is real and what is simulated', () => {
    const last = tour(facts).at(-1)!;

    expect(last.text).toMatch(/real.*simulado/s);
  });
});
