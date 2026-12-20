import { PercentPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Guide } from '../../state/guide';
import { Workbench } from '../../state/workbench';

/** What the AI is writing, what it looks at and what it could write next. */
@Component({
  selector: 'app-story-panel',
  imports: [PercentPipe],
  templateUrl: './story-panel.html',
  styleUrl: './story-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StoryPanel {
  protected readonly bench = inject(Workbench);
  protected readonly guide = inject(Guide);
  /** The attention head under the pointer, to show only what that one looks at. */
  protected readonly alone = signal<number | null>(null);

  /** The words with how marked each one is, from 0 to 1. */
  protected readonly words = computed(() => {
    const alone = this.alone();
    const heads = this.bench.attention();
    const chosen = alone === null ? heads : [heads[alone]];
    const marks = this.bench
      .words()
      .map(({ index }) => chosen.reduce((sum, looks) => sum + looks[index], 0));
    const top = Math.max(0.0001, ...marks);
    return this.bench.words().map((word) => ({ ...word, mark: marks[word.index] / top }));
  });

  protected readonly stopped = computed(() => {
    const removed = this.bench.removed();
    return removed.has('cable')
      ? 'Sem energia. Devolva o cabo para ela continuar.'
      : removed.has('chip')
        ? 'Sem chip. Devolva o chip para ela continuar.'
        : 'Quente demais. Ela volta quando a placa esfriar.';
  });

  protected toggleWriting(): void {
    if (this.bench.writing()) {
      this.bench.writing.set(false);
    } else {
      this.bench.letItWrite();
    }
  }
}
