import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { BrowserSharing } from './browser-sharing';

describe('BrowserSharing', () => {
  const picture = new Blob(['x'], { type: 'image/png' });
  let sharing: BrowserSharing;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [BrowserSharing] });
    sharing = TestBed.inject(BrowserSharing);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'canShare');
    Reflect.deleteProperty(navigator, 'share');
  });

  it('opens the share sheet with the picture, and does not mind when it is closed', async () => {
    const share = vi.fn().mockRejectedValue(new Error('closed'));
    Object.assign(navigator, { canShare: () => true, share });

    await sharing.share(picture, 'Olha isso');

    const [{ files, text }] = share.mock.calls[0];
    expect(files[0].name).toBe('desmonte-uma-ia.png');
    expect(text).toBe(`Olha isso ${location.href}`);
  });

  it('saves the picture where there is no share sheet', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:picture');
    URL.revokeObjectURL = vi.fn();
    let saved: HTMLAnchorElement | undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved = this;
    });

    await sharing.share(picture, 'Olha isso');

    expect(saved?.download).toBe('desmonte-uma-ia.png');
    expect(saved?.href).toBe('blob:picture');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:picture');
  });
});
