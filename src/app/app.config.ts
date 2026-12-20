import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import {
  ApplicationConfig,
  LOCALE_ID,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { BrowserSharing } from './infrastructure/browser-sharing';
import { BrowserVoice } from './infrastructure/browser-voice';
import { HttpModelSource } from './infrastructure/http-model-source';
import { ModelSource } from './ports/model-source';
import { Sharing } from './ports/sharing';
import { Voice } from './ports/voice';
import { Guide } from './state/guide';
import { Workbench } from './state/workbench';

registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideHttpClient(),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    { provide: ModelSource, useClass: HttpModelSource },
    { provide: Voice, useClass: BrowserVoice },
    { provide: Sharing, useClass: BrowserSharing },
    Workbench,
    Guide,
  ],
};
