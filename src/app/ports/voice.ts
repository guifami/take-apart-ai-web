/** Reads the words of Pino aloud. */
export abstract class Voice {
  abstract readonly available: boolean;
  abstract speak(text: string): void;
  abstract hush(): void;
}
