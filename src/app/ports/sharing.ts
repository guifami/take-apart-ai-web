export abstract class Sharing {
  /** Offers the picture to the apps of the device, or saves it where there is no such thing. */
  abstract share(picture: Blob, text: string): Promise<void>;
}
