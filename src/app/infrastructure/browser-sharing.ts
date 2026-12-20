import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Sharing } from '../ports/sharing';

const NAME = 'desmonte-uma-ia.png';

@Injectable()
export class BrowserSharing extends Sharing {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView!;

  async share(picture: Blob, text: string): Promise<void> {
    const { navigator, location } = this.window;
    const message = {
      files: [new this.window.File([picture], NAME, { type: picture.type })],
      text: `${text} ${location.href}`,
    };
    if (navigator.canShare?.(message)) {
      // Closing the share sheet rejects the promise, and is not an error.
      await navigator.share(message).catch(() => undefined);
      return;
    }
    const link = this.document.createElement('a');
    link.href = URL.createObjectURL(picture);
    link.download = NAME;
    link.click();
    URL.revokeObjectURL(link.href);
  }
}
