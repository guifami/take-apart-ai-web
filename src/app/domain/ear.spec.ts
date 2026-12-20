import { trainedEar } from '../testing/models';
import reference from '../testing/reference.json';
import { features } from './ear';

describe('Ear', () => {
  it('cuts the phrases like the version that was trained in Python', () => {
    expect(features(reference.phrase, trainedEar.file.buckets)).toEqual(reference.features);
  });

  it('reaches the same certainty as the version that was trained in Python', () => {
    const { intent, certainty } = trainedEar.hear(reference.phrase);
    const best = Math.max(...reference.odds);

    expect(intent).toBe(trainedEar.file.intents[reference.odds.indexOf(best)]);
    expect(intent).toBe('weights');
    expect(certainty).toBeCloseTo(best, 4);
  });

  it.each([
    ['arranca a memória', 'remove-memory'],
    ['Pra que serve a ventoinha???', 'explain-fans'],
    ['como a ia foi treinadda', 'training'],
    ['apaga a luz pino', 'lights-off'],
  ])('understands "%s"', (text, intent) => {
    expect(trainedEar.hear(text).intent).toBe(intent);
  });

  it('is not sure about a phrase without words', () => {
    expect(trainedEar.hear('🤖 ...').certainty).toBeLessThan(0.5);
  });

  it('tells how many numbers it has', () => {
    expect(trainedEar.parameters).toBe(67_120);
  });
});
