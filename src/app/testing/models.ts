import { readFileSync } from 'node:fs';
import { Ear, EarFile } from '../domain/ear';
import { Storyteller, StorytellerFile } from '../domain/storyteller';
import { fromHalf } from '../domain/weights';

/** The same files that the page downloads. */
function load<T>(name: string): { file: T; numbers: Float32Array } {
  const bytes = readFileSync(`public/models/${name}.bin`);
  return {
    file: JSON.parse(readFileSync(`public/models/${name}.json`, 'utf8')) as T,
    numbers: fromHalf(new Uint8Array(bytes).buffer),
  };
}

const story = load<StorytellerFile>('storyteller');
const ear = load<EarFile>('ear');

export const storyteller = new Storyteller(story.file, story.numbers);
export const trainedEar = new Ear(ear.file, ear.numbers);
