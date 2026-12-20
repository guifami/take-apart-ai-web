import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { partName } from '../../domain/knowledge';
import { MEMORIES, PartId } from '../../domain/parts';
import { Guide } from '../../state/guide';
import { Workbench } from '../../state/workbench';

/** Every part by its name, for whoever prefers a list, a keyboard or a screen reader to the 3D. */
@Component({
  selector: 'app-parts-panel',
  templateUrl: './parts-panel.html',
  styleUrl: './parts-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartsPanel {
  protected readonly bench = inject(Workbench);
  protected readonly guide = inject(Guide);
  protected readonly singles: readonly PartId[] = [
    'shroud',
    'fans',
    'heatsink',
    'chip',
    'power',
    'cable',
  ];
  protected readonly memories = MEMORIES;
  protected readonly name = partName;

  protected toggle(part: PartId): void {
    if (this.bench.removed().has(part)) {
      this.guide.restore(part);
    } else {
      this.guide.pull(part);
    }
  }
}
