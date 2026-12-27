import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * Downscales the photo before it is sent to Claude or stored.
 *
 * ~1200 px on the long edge keeps all details the analysis needs while the request stays small
 * (fewer image tokens = cheaper, faster upload). Works on web (canvas) and native.
 */
const ANALYSIS_EDGE = 1200;
const THUMB_EDGE = 360;
/** Sharp copy kept on the device for the finished story image (1080 × 1920) */
const STORY_EDGE = 1920;

export interface PreparedImage {
  /** JPEG base64 without data-URI prefix, for the API */
  base64: string;
  /** Small JPEG data URI, stored with the analysis for the history */
  thumbnail: string;
  width: number;
  height: number;
  /** Larger JPEG data URI for the story image (stored separately, never sent to Claude) */
  story: string;
}

async function render(uri: string, width: number, height: number, edge: number, compress: number) {
  const ctx = ImageManipulator.manipulate(uri);
  if (!width || !height) {
    // Some pickers don't report a size – read it from the decoded image.
    const original = await ctx.renderAsync();
    width = original.width;
    height = original.height;
  }
  const scale = Math.min(1, edge / Math.max(width, height, 1));
  if (scale < 1) ctx.resize(width >= height ? { width: Math.round(width * scale) } : { height: Math.round(height * scale) });
  const ref = await ctx.renderAsync();
  const result = await ref.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
  if (!result.base64) throw new Error('Das Foto konnte nicht verarbeitet werden.');
  return { base64: result.base64.replace(/^data:image\/\w+;base64,/, ''), width: result.width, height: result.height };
}

export async function prepareImage(image: { uri: string; width: number; height: number }): Promise<PreparedImage> {
  const main = await render(image.uri, image.width, image.height, ANALYSIS_EDGE, 0.85);
  const thumb = await render(image.uri, image.width, image.height, THUMB_EDGE, 0.7);
  const story = await render(image.uri, image.width, image.height, STORY_EDGE, 0.85);
  return {
    story: `data:image/jpeg;base64,${story.base64}`,
    base64: main.base64,
    thumbnail: `data:image/jpeg;base64,${thumb.base64}`,
    width: main.width,
    height: main.height,
  };
}

/** Only the large copy – used when an older analysis gets its photo again for the story image. */
export async function prepareStoryPhoto(image: { uri: string; width: number; height: number }): Promise<string> {
  const story = await render(image.uri, image.width, image.height, STORY_EDGE, 0.85);
  return `data:image/jpeg;base64,${story.base64}`;
}
