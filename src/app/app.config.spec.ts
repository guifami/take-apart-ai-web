import { PercentPipe } from '@angular/common';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { appConfig } from './app.config';
import { BrowserSharing } from './infrastructure/browser-sharing';
import { BrowserVoice } from './infrastructure/browser-voice';
import { HttpModelSource } from './infrastructure/http-model-source';
import { ModelSource } from './ports/model-source';
import { Sharing } from './ports/sharing';
import { Voice } from './ports/voice';

describe('appConfig', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: appConfig.providers }));

  it('connects each port to the browser', () => {
    expect(TestBed.inject(ModelSource)).toBeInstanceOf(HttpModelSource);
    expect(TestBed.inject(Voice)).toBeInstanceOf(BrowserVoice);
    expect(TestBed.inject(Sharing)).toBeInstanceOf(BrowserSharing);
  });

  it('writes numbers the way Brazil reads them', () => {
    const pipe = new PercentPipe(TestBed.inject(LOCALE_ID));

    expect(pipe.transform(0.805, '1.1-1')).toBe('80,5%');
  });
});
