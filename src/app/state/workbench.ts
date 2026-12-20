import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { Fittings, HEALTHY, SLOWS_AT, fever, live } from '../domain/health';
import { Event } from '../domain/knowledge';
import { PartId, isMemory, memoryIndex } from '../domain/parts';
import { Damage, END } from '../domain/storyteller';
import { NextWord, draw, grade, nextWord, opening, typeset } from '../domain/story';
import { ModelSource, Models } from '../ports/model-source';

export type Status = 'loading' | 'ready' | 'failed';

/** Slow on purpose: at full speed nobody could read. */
export const WORDS_PER_SECOND = 3.4;
const TICK = 0.1;
const REST_BETWEEN_STORIES = 4;

/** The card that is running: which parts it has, how it feels and what it is writing. */
@Injectable()
export class Workbench implements OnDestroy {
  private readonly source = inject(ModelSource);
  private models: Models | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private exam: ReturnType<typeof setTimeout> | undefined;
  private nextIn = 1;

  private readonly out = signal<ReadonlySet<PartId>>(new Set());
  private readonly quiet = signal<ReadonlySet<number>>(new Set());
  private readonly ids = signal<readonly number[]>([]);
  private readonly thought = signal<NextWord | null>(null);

  readonly status = signal<Status>('loading');
  readonly health = signal(HEALTHY);
  /** Whether the AI chooses the words by itself. */
  readonly writing = signal(true);
  readonly finished = signal(false);
  /** The share of right words, from 0 to 1, or null while it is being measured. */
  readonly accuracy = signal<number | null>(null);
  readonly events = new Subject<Event>();

  readonly removed = this.out.asReadonly();
  readonly silenced = this.quiet.asReadonly();
  readonly running = computed(() => this.health().clock > 0);
  readonly fever = computed(() => fever(this.health()));
  readonly memoriesOut = computed(() => [...this.out()].filter(isMemory).length);
  readonly options = computed(() => (this.finished() ? [] : (this.thought()?.options ?? [])));
  readonly words = computed(() => {
    const vocabulary = this.models?.storyteller.file.vocabulary ?? [];
    return typeset(
      this.ids()
        .slice(1)
        .map((id) => vocabulary[id]),
    );
  });
  /** How much the network looks at each word now, for each attention head. */
  readonly attention = computed(() =>
    (this.thought()?.attention ?? []).map((looks) => [...looks].slice(1)),
  );

  async load(): Promise<void> {
    this.status.set('loading');
    try {
      this.models = await this.source.load();
    } catch {
      this.status.set('failed');
      return;
    }
    this.status.set('ready');
    this.newStory();
    this.measure();
    this.timer = setInterval(() => this.tick(), TICK * 1000);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
    clearTimeout(this.exam);
  }

  /** The networks, for who needs to know more about them. */
  get networks(): Models | null {
    return this.models;
  }

  pull(part: PartId): void {
    this.refit(new Set([...this.out(), part]), part);
  }

  restore(part: PartId): void {
    const out = new Set(this.out());
    out.delete(part);
    this.refit(out, part);
    if (!out.size) {
      this.events.next('whole');
    }
  }

  restoreAll(): void {
    this.quiet.set(new Set());
    const hadParts = this.out().size > 0;
    this.out.set(new Set());
    this.rethink();
    this.measure();
    if (hadParts) {
      this.events.next('whole');
    }
  }

  toggleHead(head: number): void {
    const quiet = new Set(this.quiet());
    if (!quiet.delete(head)) {
      quiet.add(head);
    }
    this.quiet.set(quiet);
    this.rethink();
    this.measure();
    if (quiet.size === this.attention().length) {
      this.events.next('silent');
    }
  }

  newStory(): void {
    this.finished.set(false);
    this.nextIn = 1;
    this.ids.set(opening(this.models!.storyteller));
    this.rethink();
  }

  /** The visitor decides the next word, and the AI waits for the following one. */
  choose(id: number): void {
    this.writing.set(false);
    this.append(id);
  }

  letItWrite(): void {
    this.writing.set(true);
    if (this.finished()) {
      this.newStory();
    }
  }

  private get damage(): Damage {
    return {
      memories: new Set([...this.out()].filter(isMemory).map(memoryIndex)),
      heads: this.quiet(),
    };
  }

  private refit(out: ReadonlySet<PartId>, changed: PartId): void {
    this.out.set(out);
    if (isMemory(changed)) {
      this.rethink();
      this.measure();
    }
  }

  private rethink(): void {
    this.thought.set(nextWord(this.models!.storyteller, this.ids(), this.damage));
  }

  private append(id: number): void {
    const { context } = this.models!.storyteller.file;
    if (id === END || this.ids().length === context) {
      this.finished.set(true);
      this.nextIn = REST_BETWEEN_STORIES * WORDS_PER_SECOND;
      return;
    }
    this.ids.update((ids) => [...ids, id]);
    this.rethink();
  }

  private tick(): void {
    const before = this.health();
    const has = (part: PartId) => !this.out().has(part);
    const fittings: Fittings = {
      cable: has('cable'),
      chip: has('chip'),
      power: has('power'),
      heatsink: has('heatsink'),
      fans: has('fans'),
      shroud: has('shroud'),
    };
    const now = live(before, fittings, this.writing(), TICK);
    this.health.set(now);

    if (now.tripped !== before.tripped) {
      this.events.next(now.tripped ? 'tripped' : 'back');
    } else if (
      before.temperature <= SLOWS_AT &&
      now.temperature > SLOWS_AT &&
      fittings.heatsink &&
      now.clock > 0
    ) {
      this.events.next('slow');
    }

    this.nextIn -= TICK * WORDS_PER_SECOND * now.clock;
    if (this.writing() && this.nextIn <= 0) {
      this.nextIn += 1;
      if (this.finished()) {
        this.newStory();
      } else {
        this.append(draw(this.thought()!.odds, Math.random()));
      }
    }
  }

  /** Gives the network a test, one story at a time so that the page never stops. */
  private measure(): void {
    clearTimeout(this.exam);
    const { damage } = this;
    const { storyteller } = this.models!;
    const waiting = [...storyteller.file.exam];
    let right = 0;
    let total = 0;
    this.accuracy.set(null);
    const step = () => {
      const mark = grade(storyteller, waiting.pop()!, damage);
      right += mark.right;
      total += mark.total;
      if (waiting.length) {
        this.exam = setTimeout(step, 12);
        return;
      }
      this.accuracy.set(right / total);
      if (damage.memories.size === 1) {
        this.events.next('measured');
      }
    };
    this.exam = setTimeout(step, 12);
  }
}
