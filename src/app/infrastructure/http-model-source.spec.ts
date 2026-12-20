import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HttpModelSource } from './http-model-source';

describe('HttpModelSource', () => {
  it('puts each network together from its two files', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), HttpModelSource],
    });
    const server = TestBed.inject(HttpTestingController);
    const loading = TestBed.inject(HttpModelSource).load();

    server.expectOne('models/storyteller.json').flush({ vocabulary: ['<fim>', 'era'] });
    server.expectOne('models/storyteller.bin').flush(new Uint16Array([0x3c00, 0x4000]).buffer);
    server.expectOne('models/ear.json').flush({ intents: ['hello'] });
    server.expectOne('models/ear.bin').flush(new Uint16Array([0x3c00]).buffer);
    const { storyteller, ear } = await loading;

    expect(storyteller.parameters).toBe(2);
    expect(storyteller.encode('era')).toEqual([1]);
    expect(ear.parameters).toBe(1);
    expect(ear.file.intents).toEqual(['hello']);
  });
});
