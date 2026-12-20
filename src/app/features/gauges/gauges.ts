import { DecimalPipe, PercentPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SLOWS_AT } from '../../domain/health';
import { WORDS_PER_SECOND, Workbench } from '../../state/workbench';

/** The instruments of the bench: what the missing parts do, in numbers. */
@Component({
  selector: 'app-gauges',
  imports: [DecimalPipe, PercentPipe],
  templateUrl: './gauges.html',
  styleUrl: './gauges.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Gauges {
  protected readonly bench = inject(Workbench);
  protected readonly hot = computed(() => this.bench.health().temperature > SLOWS_AT);
  protected readonly speed = computed(() => this.bench.health().clock * WORDS_PER_SECOND);
}
