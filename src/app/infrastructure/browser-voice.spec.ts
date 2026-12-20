import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { BrowserVoice } from './browser-voice';

describe('BrowserVoice', () => {
  const speech = { speak: vi.fn(), cancel: vi.fn(), getVoices: vi.fn(() => [] as unknown[]) };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [BrowserVoice] });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(readonly text: string) {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('reads aloud with a Brazilian voice, cutting what it was saying', () => {
    vi.stubGlobal('speechSynthesis', speech);
    const brazilian = { lang: 'pt_BR' };
    speech.getVoices.mockReturnValueOnce([{ lang: 'en-US' }, brazilian]);
    const voice = TestBed.inject(BrowserVoice);

    voice.speak('Oi');

    expect(voice.available).toBe(true);
    expect(speech.cancel).toHaveBeenCalledBefore(speech.speak);
    expect(speech.speak.mock.calls[0][0]).toMatchObject({
      text: 'Oi',
      lang: 'pt-BR',
      voice: brazilian,
    });
  });

  it('leaves the voice to the system when there is no Brazilian one', () => {
    vi.stubGlobal('speechSynthesis', speech);
    const voice = TestBed.inject(BrowserVoice);

    voice.speak('Oi');
    voice.hush();

    expect(speech.speak.mock.calls[0][0].voice).toBeNull();
    expect(speech.cancel).toHaveBeenCalledTimes(2);
  });

  it('stays quiet in a browser without speech', () => {
    vi.stubGlobal('speechSynthesis', undefined);
    const voice = TestBed.inject(BrowserVoice);

    voice.speak('Oi');
    voice.hush();

    expect(voice.available).toBe(false);
  });
});
