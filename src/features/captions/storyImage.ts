import type { Caption } from './types';

/** The story image is made with the browser's canvas; the (future) native app doesn't have it yet. */
export const storyImageSupported = false;

export async function renderStoryImage(_photoUri: string, _caption: Caption): Promise<Blob> {
  throw new Error('Das Story-Bild gibt es bisher nur in der Web-App.');
}
