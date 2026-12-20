import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Voice } from '../ports/voice';

/** The voice that the system already has. Some browsers have none. */
@Injectable()
export class BrowserVoice extends Voice {
  private readonly window = inject(DOCUMENT).defaultView!;
  private readonly speech: SpeechSynthesis | undefined = this.window.speechSynthesis;

  readonly available = this.speech !== undefined;

  speak(text: string): void {
    if (!this.speech) {
      return;
    }
    this.speech.cancel();
    const words = new this.window.SpeechSynthesisUtterance(text);
    words.lang = 'pt-BR';
    words.pitch = 1.5;
    words.rate = 1.12;
    words.voice = this.speech.getVoices().find(({ lang }) => /^pt[-_]BR$/i.test(lang)) ?? null;
    this.speech.speak(words);
  }

  hush(): void {
    this.speech?.cancel();
  }
}
