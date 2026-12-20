import { Ear } from '../domain/ear';
import { Storyteller } from '../domain/storyteller';

export interface Models {
  storyteller: Storyteller;
  ear: Ear;
}

/** Where the trained networks come from. */
export abstract class ModelSource {
  abstract load(): Promise<Models>;
}
