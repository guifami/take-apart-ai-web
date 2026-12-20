import { Mood } from '../domain/mood';
import { PartId, Place } from '../domain/parts';

/** Everything that the 3D scene needs to know to draw the moment. */
export interface SceneState {
  removed: ReadonlySet<PartId>;
  /** The part that the camera looks at. */
  focus: Place | null;
  /** From 0, closed, to 1, with the layers apart. */
  open: number;
  dark: boolean;
  /** How fast the electricity moves, from 0 to 1. */
  clock: number;
  /** How fast the fans turn, from 0 to 1. */
  wind: number;
  /** From 0, cold, to 1, about to shut down. */
  heat: number;
  /** How bright each attention head is, from 0 to 1. */
  heads: readonly number[];
  mood: Mood;
  talking: boolean;
  /** Without movement, for who asked the system for it. */
  calm: boolean;
}

export interface SceneEvents {
  pick(place: Place | null): void;
  pull(part: PartId): void;
  poke(): void;
}

/** The space that is free for the card, in pixels from each side of the stage. */
export interface Frame {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** The place of Pino on the stage: the middle, and how tall the robot can be. */
  perch: { x: number; y: number; height: number };
}

export interface Scene {
  update(state: SceneState): void;
  setFrame(frame: Frame): void;
  /** A picture of this moment, with the story under the card. */
  photograph(story: string): Promise<Blob>;
  dispose(): void;
}

/** Who knows how to put the card on a canvas. */
export abstract class Theater {
  /** Rejects when the browser cannot draw in 3D. */
  abstract open(canvas: HTMLCanvasElement, state: SceneState, events: SceneEvents): Promise<Scene>;
}
