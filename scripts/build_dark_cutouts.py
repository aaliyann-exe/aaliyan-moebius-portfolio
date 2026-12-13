"""Build the two dark-defringed portrait cutouts (pic-1 and pic-6 only)."""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "portraits"
SURFACE = np.array([8, 8, 10], np.float32)
MAX_HEIGHT = 1400
MODEL = "isnet-general-use"


def load(name, box=None):
    image = ImageOps.exif_transpose(Image.open(ROOT / "originals" / name)).convert("RGB")
    return image.crop(box) if box else image


def matte(image, session):
    mask = remove(image, session=session, only_mask=True, post_process_mask=False)
    return np.array(mask.convert("L"), np.float32) / 255.0


def largest_component(alpha):
    count, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > 0.5).astype(np.uint8), 8)
    if count < 2:
        return alpha
    main = (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    return alpha * cv2.dilate(main, np.ones((9, 9), np.uint8))


def clean_chair_gaps(rgb, alpha):
    """Drop wall pixels (flat grey / tan wood) trapped between chair, arms and legs."""
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    mask = np.where(alpha > 0.5, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8)
    kernel = np.ones((21, 21), np.uint8)
    mask[cv2.erode((alpha > 0.95).astype(np.uint8), kernel) > 0] = cv2.GC_FGD
    mask[cv2.dilate((alpha > 0.05).astype(np.uint8), kernel) == 0] = cv2.GC_BGD
    cv2.setRNGSeed(0)
    cv2.grabCut(bgr, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    keep = np.isin(mask, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.float32)
    out = np.minimum(alpha, cv2.GaussianBlur(keep, (0, 0), 0.8))
    # trousers and seat come out of the matte half transparent: make their interior solid
    core = cv2.erode(keep, np.ones((7, 7), np.uint8))
    low = int(alpha.shape[0] * 0.62)
    out[low:] = np.maximum(out[low:], core[low:])
    # wall seen between the torso and the chair arm (source pixels of pic-1)
    gap = out[1060:1350, 1110:1240]
    gap[gap < 0.92] = 0
    return out


def erode_halo(alpha, pixels):
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (pixels * 2 + 1,) * 2)
    alpha = cv2.erode(alpha, kernel)
    alpha = cv2.GaussianBlur(alpha, (0, 0), 0.7)
    return np.clip((alpha - 0.06) / 0.9, 0, 1)


def decontaminate_red(rgb, alpha):
    """Neutralise red-wall spill on the soft rim and the few pixels just inside it."""
    solid = (alpha > 0.98).astype(np.uint8)
    rim = (alpha > 0) & (cv2.erode(solid, np.ones((9, 9), np.uint8)) == 0)
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.float32)
    hue, sat = hsv[..., 0], hsv[..., 1]
    red = rim & ((hue <= 9) | (hue >= 168)) & (sat > 110)
    hsv[..., 0][red] = 12
    hsv[..., 1][red] *= 0.4
    hsv[..., 2][red] *= 0.75
    return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB), int(red.sum())


def decontaminate_edges(rgb, alpha):
    """Pull rim colour from the interior, then toward the surface as alpha drops."""
    core = cv2.erode((alpha > 0.95).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32)
    weight = cv2.GaussianBlur(core, (0, 0), 5)
    inner = cv2.GaussianBlur(rgb.astype(np.float32) * core[..., None], (0, 0), 5)
    inner = np.where(weight[..., None] > 1e-4, inner / np.maximum(weight[..., None], 1e-4), SURFACE)

    rim = ((1 - core) * (alpha > 0))[..., None]
    color = rgb.astype(np.float32)
    # never let the rim end up brighter than the subject beside it
    color = color * (1 - rim) + np.minimum(color, inner) * rim
    spill = ((1 - alpha) * 0.85)[..., None] * rim
    color = color * (1 - spill) + SURFACE * spill
    color[alpha <= 0] = SURFACE
    return np.clip(color, 0, 255)


def melt_bottom(color, alpha, fraction):
    height = alpha.shape[0]
    start = int(height * (1 - fraction))
    t = np.linspace(0, 1, height - start, dtype=np.float32)
    fade = 1 - t * t * (3 - 2 * t)
    alpha[start:] *= fade[:, None]
    blend = (1 - fade)[:, None, None]
    color[start:] = color[start:] * (1 - blend) + SURFACE * blend
    return color, alpha


def trim(color, alpha, pad=8):
    ys, xs = np.where(alpha > 0.02)
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, alpha.shape[0])
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, alpha.shape[1])
    return color[y0:y1, x0:x1], alpha[y0:y1, x0:x1]


def save(name, color, alpha):
    rgba = np.dstack([color, alpha * 255]).round().astype(np.uint8)
    image = Image.fromarray(rgba, "RGBA")
    if image.height > MAX_HEIGHT:
        width = round(image.width * MAX_HEIGHT / image.height)
        image = image.convert("RGBa").resize((width, MAX_HEIGHT), Image.LANCZOS).convert("RGBA")
    image.info = {}  # no EXIF or other metadata
    image.save(OUT / f"{name}.png", optimize=True)
    image.save(OUT / f"{name}.webp", quality=90, alpha_quality=100, method=6)
    return image


def halo_report(name, image):
    """Mean luminance over the surface: 3px silhouette rim vs the band just inside."""
    data = np.array(image, np.float32)
    alpha = data[..., 3] / 255
    comp = data[..., :3] * alpha[..., None] + SURFACE * (1 - alpha[..., None])
    lum = comp @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    shape = (alpha > 0.1).astype(np.uint8)
    inner3 = cv2.erode(shape, np.ones((7, 7), np.uint8))
    inner9 = cv2.erode(shape, np.ones((19, 19), np.uint8))
    rim = lum[(shape - inner3) > 0].mean()
    inside = lum[(inner3 - inner9) > 0].mean()
    print(f"{name}: {image.width}x{image.height} rim={rim:.1f} inside={inside:.1f}")
    assert rim <= inside, f"{name}: bright halo"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    session = new_session(MODEL)

    # hero: seated. Boxes are in source pixels.
    hero = load("pic-1.jpg")
    rgb = np.array(hero)
    alpha = largest_component(matte(hero, session))
    alpha = clean_chair_gaps(rgb, alpha)
    # the foreground table is not part of the portrait
    alpha[int(rgb.shape[0] * 0.868):] = 0
    alpha = erode_halo(alpha, 2)
    color = decontaminate_edges(rgb, alpha)
    color, alpha = trim(color, alpha, pad=0)
    color, alpha = melt_bottom(color, alpha, 0.16)
    halo_report("hero-cutout", save("hero-cutout", color, alpha))

    # standing: crop around the figure first for a sharper matte
    standing = load("pic-6.jpeg", box=(600, 1850, 1200, 3580))
    rgb = np.array(standing)
    alpha = erode_halo(largest_component(matte(standing, session)), 2)
    rgb, count = decontaminate_red(rgb, alpha)
    print(f"standing: {count} red rim pixels neutralised")
    color = decontaminate_edges(rgb, alpha)
    halo_report("standing-cutout", save("standing-cutout", *trim(color, alpha)))


if __name__ == "__main__":
    main()
