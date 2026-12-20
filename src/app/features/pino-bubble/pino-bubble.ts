import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Voice } from '../../ports/voice';
import { Guide } from '../../state/guide';

/** What Pino says, with the answers that fit, and the place to ask. */
@Component({
  selector: 'app-pino-bubble',
  templateUrl: './pino-bubble.html',
  styleUrl: './pino-bubble.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PinoBubble {
  protected readonly guide = inject(Guide);
  protected readonly voice = inject(Voice);

  protected ask(event: Event, question: HTMLInputElement): void {
    event.preventDefault();
    this.guide.ask(question.value);
    question.value = '';
  }
}
