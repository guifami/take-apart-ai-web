import { Scene, SceneEvents, SceneState, Theater } from '../app/ports/theater';

/** Three.js only arrives after the page, so the text never waits for it. */
export class ThreeTheater extends Theater {
  async open(canvas: HTMLCanvasElement, state: SceneState, events: SceneEvents): Promise<Scene> {
    const [{ Stage }] = await Promise.all([
      import('./stage'),
      // The names printed on the card are drawn with these.
      document.fonts.load('800 40px "Hubot Sans Variable"'),
      document.fonts.load('600 40px "Mona Sans Variable"'),
    ]);
    return new Stage(canvas, state, events);
  }
}
