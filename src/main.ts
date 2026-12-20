import { mergeApplicationConfig } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { Theater } from './app/ports/theater';
import { ThreeTheater } from './scene/three-theater';

// The scene enters here, at the door, so that nothing inside the app knows Three.js.
const withScene = mergeApplicationConfig(appConfig, {
  providers: [{ provide: Theater, useClass: ThreeTheater }],
});

bootstrapApplication(App, withScene).catch((error) => console.error(error));
