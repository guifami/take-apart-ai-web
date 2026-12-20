import { Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Storyteller } from '../domain/storyteller';
import { ModelSource, Models } from '../ports/model-source';
import { Sharing } from '../ports/sharing';
import { Scene, SceneEvents, Theater } from '../ports/theater';
import { Voice } from '../ports/voice';
import { Guide } from '../state/guide';
import { Workbench } from '../state/workbench';
import { storyteller, trainedEar } from './models';

/** The real networks, with a short exam so that the tests are quick. */
export const models: Models = {
  storyteller: Object.assign(Object.create(Storyteller.prototype) as Storyteller, storyteller, {
    file: { ...storyteller.file, exam: storyteller.file.exam.slice(0, 2) },
  }),
  ear: trainedEar,
};

export const source = { load: vi.fn<() => Promise<Models>>() };
export const voice = { available: true, speak: vi.fn(), hush: vi.fn() };
export const sharing = { share: vi.fn<Sharing['share']>() };
export const scene = {
  update: vi.fn<Scene['update']>(),
  setFrame: vi.fn<Scene['setFrame']>(),
  photograph: vi.fn<Scene['photograph']>(),
  dispose: vi.fn<Scene['dispose']>(),
};
export const theater = { open: vi.fn<Theater['open']>() };

export let resized: () => void;

/** Everything that jsdom does not have, and nothing that depends on the internet. */
export function prepare({ calm = true } = {}): void {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: calm }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  source.load.mockResolvedValue(models);
  theater.open.mockResolvedValue(scene);
  scene.photograph.mockResolvedValue(new Blob(['picture'], { type: 'image/png' }));
  const providers: Provider[] = [
    { provide: ModelSource, useValue: source },
    { provide: Voice, useValue: voice },
    { provide: Sharing, useValue: sharing },
    { provide: Theater, useValue: theater },
    Workbench,
    Guide,
  ];
  TestBed.configureTestingModule({ providers });
}

export function cleanUp(): void {
  TestBed.resetTestingModule();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
}

/** A bench with the networks loaded and the first exam already graded. */
export async function running(): Promise<Workbench> {
  const bench = TestBed.inject(Workbench);
  await bench.load();
  await vi.advanceTimersByTimeAsync(50);
  return bench;
}

export const events = (): SceneEvents => theater.open.mock.calls[0][2];
