import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { SLOWS_AT } from './domain/health';
import { plain } from './domain/story';
import { Gauges } from './features/gauges/gauges';
import { PartsPanel } from './features/parts-panel/parts-panel';
import { PinoBubble } from './features/pino-bubble/pino-bubble';
import { StoryPanel } from './features/story-panel/story-panel';
import { Sharing } from './ports/sharing';
import { Frame, Scene, SceneState, Theater } from './ports/theater';
import { Guide, REPOSITORY } from './state/guide';
import { Workbench } from './state/workbench';

/** Below this width, the panels go under the card instead of around it. */
const WIDE = 900;
const UNDER_THE_BUTTONS = 50;

@Component({
  selector: 'app-root',
  imports: [Gauges, PartsPanel, PinoBubble, StoryPanel],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.dark]': 'guide.dark()' },
})
export class App implements AfterViewInit {
  protected readonly bench = inject(Workbench);
  protected readonly guide = inject(Guide);
  protected readonly repository = REPOSITORY;
  protected readonly flat = signal(false);
  protected readonly raised = signal(false);

  private readonly theater = inject(Theater);
  private readonly sharing = inject(Sharing);
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView!;
  private readonly destroyed = inject(DestroyRef);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('stage');
  private readonly perch = viewChild.required<ElementRef<HTMLElement>>('perch');
  private scene: Scene | null = null;

  private readonly state = computed<SceneState>(() => {
    const { temperature, clock } = this.bench.health();
    const silenced = this.bench.silenced();
    const removed = this.bench.removed();
    const blowing = !removed.has('cable') && !removed.has('fans');
    return {
      removed,
      focus: this.guide.focus(),
      open: this.guide.open(),
      dark: this.guide.dark(),
      clock,
      wind: blowing ? 0.35 + 0.65 * Math.min(1, temperature / SLOWS_AT) : 0,
      heat: this.bench.fever(),
      heads: this.bench
        .attention()
        .map((looks, head) => (silenced.has(head) ? 0 : 0.3 + 0.7 * Math.max(0, ...looks))),
      mood: this.guide.mood(),
      talking: this.guide.talking(),
      calm: this.guide.calm,
    };
  });

  private readonly drawing = effect(() => {
    const state = this.state();
    this.scene?.update(state);
  });

  ngAfterViewInit(): void {
    void this.bench.load();
    void this.raise();
    this.guide.wishes.subscribe((wish) => {
      if (wish === 'share') {
        void this.share();
      } else {
        this.window.open(REPOSITORY, '_blank', 'noopener');
      }
    });
  }

  protected async share(): Promise<void> {
    if (!this.scene) {
      return;
    }
    const story = plain(this.bench.words().map(({ text }) => text));
    const picture = await this.scene.photograph(story);
    const out = this.bench.removed().size;
    const deed = out
      ? `Arranquei ${out === 1 ? 'uma peça' : `${out} peças`} de uma IA ligada.`
      : '';
    await this.sharing.share(picture, `${deed} Olha o que ela escreveu: “${story}”`.trim());
  }

  private async raise(): Promise<void> {
    try {
      this.scene = await this.theater.open(this.canvas().nativeElement, this.state(), {
        pick: (place) => this.guide.visit(place),
        pull: (part) => this.guide.pull(part),
        poke: () => this.guide.poke(),
      });
    } catch {
      this.flat.set(true);
      return;
    }
    const { scene } = this;
    const fit = () => scene.setFrame(this.frame());
    const observer = new this.window.ResizeObserver(fit);
    observer.observe(this.canvas().nativeElement);
    fit();
    scene.update(this.state());
    this.raised.set(true);
    this.destroyed.onDestroy(() => {
      observer.disconnect();
      scene.dispose();
    });
  }

  /** The part of the stage where the card is free to be, beside Pino and under the buttons. */
  private frame(): Frame {
    const stage = this.canvas().nativeElement.getBoundingClientRect();
    const perch = this.perch().nativeElement.getBoundingClientRect();
    const wide = this.window.innerWidth >= WIDE;
    return {
      left: 0,
      top: UNDER_THE_BUTTONS,
      right: (stage.right - perch.left) * (wide ? 1 : 0.5),
      bottom: 0,
      perch: {
        x: perch.left - stage.left + perch.width / 2,
        y: perch.top - stage.top + perch.height / 2,
        height: perch.height,
      },
    };
  }
}
