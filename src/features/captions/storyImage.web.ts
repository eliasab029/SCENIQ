import type { Caption, CaptionFont, CaptionSize } from './types';

/**
 * Renders the finished story picture (1080 × 1920 JPEG) in the browser: the photo fills the
 * frame, the caption sits where Claude suggested, in its colour, size and font style.
 * Same proportions as StoryPreview, so the result looks like the preview.
 */
export const storyImageSupported = typeof document !== 'undefined';

const W = 1080;
const H = 1920;
const SIZE_FACTOR: Record<CaptionSize, number> = { small: 0.075, medium: 0.1, large: 0.14 };
const FONT: Record<CaptionFont, { family: string; weight: string; style: string; upper: boolean }> = {
  serif: { family: 'InstrumentSerif_400Regular', weight: '400', style: 'normal', upper: false },
  sans: { family: 'Inter_500Medium', weight: '500', style: 'normal', upper: false },
  typewriter: { family: '"Courier New", Courier, monospace', weight: '400', style: 'normal', upper: false },
  bold: { family: 'Inter_700Bold', weight: '700', style: 'normal', upper: true },
  script: { family: 'InstrumentSerif_400Regular_Italic', weight: '400', style: 'italic', upper: false },
};

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Das Foto konnte nicht geladen werden.'));
    img.src = uri;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines;
}

export async function renderStoryImage(photoUri: string, caption: Caption): Promise<Blob> {
  const img = await loadImage(photoUri);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Dieser Browser kann keine Bilder erzeugen.');

  // Photo: fill the 9:16 frame (like Instagram does), centred
  const scale = Math.max(W / img.width, H / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);

  // Caption
  const f = FONT[caption.font];
  const size = Math.round(W * SIZE_FACTOR[caption.size]);
  const font = `${f.style} ${f.weight} ${size}px ${f.family}`;
  await document.fonts?.load(font).catch(() => {});
  ctx.font = font;
  ctx.fillStyle = caption.color.hex;
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;

  const padX = W * 0.07;
  const padY = W * 0.2;
  const text = f.upper ? caption.text.toUpperCase() : caption.text;
  const lines = wrap(ctx, text, W - 2 * padX);
  const lineHeight = Math.round(size * 1.2);
  const blockH = lines.length * lineHeight;

  const [v, h] = caption.position === 'center' ? ['center', 'center'] : caption.position.split('_');
  const top = v === 'top' ? padY : v === 'bottom' ? H - padY - blockH : (H - blockH) / 2;
  ctx.textAlign = h === 'left' ? 'left' : h === 'right' ? 'right' : 'center';
  const x = h === 'left' ? padX : h === 'right' ? W - padX : W / 2;
  lines.forEach((line, i) => ctx.fillText(line, x, top + i * lineHeight));

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Das Bild konnte nicht erzeugt werden.'))), 'image/jpeg', 0.92),
  );
}
