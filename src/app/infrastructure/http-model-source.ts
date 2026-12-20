import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Ear, EarFile } from '../domain/ear';
import { Storyteller, StorytellerFile } from '../domain/storyteller';
import { fromHalf } from '../domain/weights';
import { ModelSource, Models } from '../ports/model-source';

/** Downloads the two networks, which are ordinary files next to the page. */
@Injectable()
export class HttpModelSource extends ModelSource {
  private readonly http = inject(HttpClient);

  async load(): Promise<Models> {
    const [story, ear] = await Promise.all([
      this.network<StorytellerFile>('storyteller'),
      this.network<EarFile>('ear'),
    ]);
    return {
      storyteller: new Storyteller(story.file, story.numbers),
      ear: new Ear(ear.file, ear.numbers),
    };
  }

  private async network<T>(name: string): Promise<{ file: T; numbers: Float32Array }> {
    const [file, bytes] = await Promise.all([
      firstValueFrom(this.http.get<T>(`models/${name}.json`)),
      firstValueFrom(this.http.get(`models/${name}.bin`, { responseType: 'arraybuffer' })),
    ]);
    return { file, numbers: fromHalf(bytes) };
  }
}
