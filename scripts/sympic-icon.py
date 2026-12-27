"""
Generates every SYMPIC icon file from the chosen icon artwork.

Source: assets/images/sympic-icon-source.png – the owner's chosen icon (a folded-ribbon "S" in rosé/sand
on ivory), delivered as a rounded tile on black. The script cuts the tile out, rebuilds the ivory background
smoothly up to the edges (full-bleed squares, because iOS/Android/PWA round the corners themselves) and
writes all sizes.

Run from the repo root:  python3 scripts/sympic-icon.py   (needs Pillow + numpy)
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = 'assets/images/sympic-icon-source.png'

src = Image.open(SRC).convert('RGB')
a = np.asarray(src).astype(np.float64)
H, W, _ = a.shape

# --- the tile (everything that is not the black surround), shrunk so no edge shadow remains
bright = Image.fromarray(((a.sum(2) > 600) * 255).astype(np.uint8)).copy()
ImageDraw.floodfill(bright, (0, 0), 128)  # mark the black surround that touches the border
tile = Image.fromarray(((np.asarray(bright) != 128) * 255).astype(np.uint8))
tile_core = tile.filter(ImageFilter.MinFilter(41))
# --- the "S": clearly darker/warmer than the ivory background
ys, xs = np.mgrid[0:H, 0:W]
core = np.asarray(tile_core) > 0

# fit a smooth (quadratic) background surface to ivory pixels far from the S
s_rough = (a[..., 2] < 226) & core
s_zone = np.asarray(Image.fromarray((s_rough * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(61))) > 0
bgmask = core & ~s_zone
X = (xs / W - 0.5)[bgmask]
Y = (ys / H - 0.5)[bgmask]
A = np.stack([np.ones_like(X), X, Y, X * X, X * Y, Y * Y], 1)
coef = [np.linalg.lstsq(A, a[..., c][bgmask], rcond=None)[0] for c in range(3)]


def background(size, cx, cy, scale):
    """Fitted ivory surface for an output square; (cx, cy) source centre, scale source px per output px."""
    oy, ox = np.mgrid[0:size, 0:size]
    sx = (cx + (ox - size / 2) * scale) / W - 0.5
    sy = (cy + (oy - size / 2) * scale) / H - 0.5
    B = np.stack([np.ones_like(sx), sx, sy, sx * sx, sx * sy, sy * sy], -1)
    return np.clip(np.stack([B @ c for c in coef], -1), 0, 255)


# keep the original pixels inside the tile, blend softly into the fitted surface towards the edge
keep = np.asarray(tile_core.filter(ImageFilter.GaussianBlur(10))).astype(np.float64)[..., None] / 255
full_bg = background(max(H, W), W / 2, H / 2, 1)[: H, : W]
clean = keep * a + (1 - keep) * full_bg  # source-sized, no black corners

# S silhouette (for the monochrome icon and the transparent mark)
diff = (full_bg - a).clip(0).sum(2)
alpha = np.clip((diff - 8) / 22, 0, 1) * core
alpha_img = (
    Image.fromarray(((alpha > 0.5) * 255).astype(np.uint8))
    .filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))  # drop compression specks
    .filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7))  # close small gaps at the folds
    .filter(ImageFilter.MinFilter(3))  # 1 px inside, so no light rim on dark surfaces
    .filter(ImageFilter.GaussianBlur(1))
)

# centre of the artwork = centre of the S
sy_, sx_ = np.nonzero(alpha > 0.5)
CX, CY = (sx_.min() + sx_.max()) / 2, (sy_.min() + sy_.max()) / 2
TILE = 1000  # source px that make up one icon square at "normal" size (the tile width)


def square(size, zoom=1.0):
    """Full-bleed square icon. zoom < 1 makes the S smaller (more ivory around it)."""
    scale = TILE / size / zoom
    out = background(size, CX, CY, scale)
    # paste the cleaned source over the fitted surface (same colours where the source exists)
    crop = Image.fromarray(clean.astype(np.uint8))
    w = round(W / scale); h = round(H / scale)
    small = np.asarray(crop.resize((w, h), Image.LANCZOS)).astype(np.float64)
    x0 = round(size / 2 - CX / scale); y0 = round(size / 2 - CY / scale)
    ox0, oy0 = max(0, x0), max(0, y0)
    ox1, oy1 = min(size, x0 + w), min(size, y0 + h)
    out[oy0:oy1, ox0:ox1] = small[oy0 - y0:oy1 - y0, ox0 - x0:ox1 - x0]
    return Image.fromarray(out.astype(np.uint8))


def rounded(img, radius_ratio=0.225):
    size = img.width
    k = 4
    m = Image.new('L', (size * k, size * k), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * k - 1, size * k - 1], radius=size * k * radius_ratio, fill=255)
    out = img.convert('RGBA')
    out.putalpha(m.resize((size, size), Image.LANCZOS))
    return out


def silhouette(size, zoom, color=(255, 255, 255)):
    scale = TILE / size / zoom
    w = round(W / scale); h = round(H / scale)
    al = alpha_img.resize((w, h), Image.LANCZOS)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    layer = Image.new('RGBA', (w, h), color + (0,))
    layer.putalpha(al)
    out.paste(layer, (round(size / 2 - CX / scale), round(size / 2 - CY / scale)), layer)
    return out


if __name__ == '__main__':
    icon = square(1024)
    icon.save('assets/images/icon.png')
    for s, name in [(512, 'public/icon-512.png'), (192, 'public/icon-192.png'), (180, 'public/apple-touch-icon.png')]:
        icon.resize((s, s), Image.LANCZOS).save(name)
    rounded(square(256)).save('assets/images/logo-mark.png')
    fav = rounded(square(48, zoom=1.15))
    fav.save('public/favicon-48.png'); fav.save('assets/images/favicon.png')
    rounded(square(512)).save('assets/images/splash-icon.png')
    # Android adaptive icon: S inside the 66 % safe zone, ivory background
    square(1024, zoom=0.72).save('assets/images/android-icon-foreground.png')
    bgc = tuple(int(v) for v in background(1, CX, CY, 1)[0, 0])
    Image.new('RGB', (1024, 1024), bgc).save('assets/images/android-icon-background.png')
    silhouette(1024, 0.72).save('assets/images/android-icon-monochrome.png')
    # the S alone (original colours, transparent background) for decoration on dark surfaces
    x0, x1, y0, y1 = sx_.min() - 4, sx_.max() + 5, sy_.min() - 4, sy_.max() + 5
    s_rgba = Image.fromarray(a.astype(np.uint8)).convert('RGBA')
    s_rgba.putalpha(alpha_img)
    s_rgba = s_rgba.crop((x0, y0, x1, y1))
    s_rgba.resize((round(s_rgba.width * 360 / s_rgba.height), 360), Image.LANCZOS).save('assets/images/logo-s.png')
    print('background colour', '#%02X%02X%02X' % bgc)
