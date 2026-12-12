"""Portrait cutouts, depth map, night plate and contact sheet. Outputs carry no metadata."""
import io
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageCms, ImageOps
from rembg import new_session, remove
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "originals"
OUT = ROOT / "public" / "images" / "portraits"
SESSION = new_session("isnet-general-use")
RNG = np.random.default_rng(2026)


def load(name):
    """Upright sRGB array. Convert from the embedded profile before dropping it."""
    im = Image.open(SRC / name)
    icc = im.info.get("icc_profile")
    im = ImageOps.exif_transpose(im).convert("RGB")
    if icc:
        im = ImageCms.profileToProfile(
            im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile("sRGB"))
    return np.array(im)


def crop(a, x0, y0, x1, y1):
    h, w = a.shape[:2]
    return a[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)].copy()


def fit_height(a, height):
    h, w = a.shape[:2]
    return np.array(Image.fromarray(a).resize((round(w * height / h), height), Image.LANCZOS))


def matte(rgb):
    """RGBA cutout, largest connected subject only."""
    rgba = np.array(remove(
        Image.fromarray(rgb), session=SESSION, alpha_matting=True,
        alpha_matting_foreground_threshold=240, alpha_matting_background_threshold=15,
        alpha_matting_erode_size=8))
    a = rgba[..., 3].copy()
    labels, n = ndimage.label(a > 24)
    if n > 1:
        big = 1 + int(np.argmax(ndimage.sum_labels(np.ones_like(a), labels, range(1, n + 1))))
        a[~ndimage.binary_dilation(labels == big, iterations=4)] = 0
    a[a < 8] = 0
    a[a > 247] = 255
    rgba[..., 3] = a
    return rgba


def grade(rgb, grain=3.0):
    """Gentle warm S-curve plus monochrome paper grain."""
    x = rgb.astype(np.float32) / 255
    x += 0.18 * (x * x * (3 - 2 * x) - x)
    x *= np.array([1.018, 1.0, 0.975], np.float32)
    noise = cv2.GaussianBlur(RNG.standard_normal(rgb.shape[:2]).astype(np.float32), (0, 0), 0.6)
    x += (noise / noise.std() * grain / 255)[..., None]
    return np.clip(x * 255 + 0.5, 0, 255).astype(np.uint8)


def trim(rgba, pad=8, bottom=True):
    ys, xs = np.nonzero(rgba[..., 3])
    h, w = rgba.shape[:2]
    y1 = min(h, ys.max() + 1 + pad) if bottom else h
    return rgba[max(0, ys.min() - pad):y1, max(0, xs.min() - pad):min(w, xs.max() + 1 + pad)].copy()


def save(a, name, **kw):
    """Rebuild from the raw array so no EXIF/XMP/ICC can carry over."""
    im = Image.fromarray(np.ascontiguousarray(a))
    if name.endswith(".webp"):
        kw = {"quality": 88, "method": 6, "exact": False, **kw}
    else:
        kw = {"optimize": True, **kw}
    im.save(OUT / name, **kw)


def save_pair(rgba, stem):
    rgba[rgba[..., 3] == 0, :3] = 0
    save(rgba, f"{stem}.png")
    save(rgba, f"{stem}.webp", quality=90, alpha_quality=100)


def depth_map(rgba):
    a = rgba[..., 3].astype(np.float32) / 255
    lum = cv2.cvtColor(rgba[..., :3], cv2.COLOR_RGB2GRAY).astype(np.float32) / 255
    # pad so the flat bottom crop edge counts as outside, matching the other edges
    dist = ndimage.distance_transform_edt(np.pad(a > 0.5, 1))[1:-1, 1:-1]
    dome = np.sqrt(dist / max(dist.max(), 1))
    soft = cv2.GaussianBlur(lum, (0, 0), 4)
    edges = cv2.magnitude(cv2.Sobel(soft, cv2.CV_32F, 1, 0), cv2.Sobel(soft, cv2.CV_32F, 0, 1))
    edges /= max(np.percentile(edges, 99), 1e-6)
    d = 0.68 * dome + 0.24 * soft + 0.08 * np.clip(edges, 0, 1)
    d = cv2.GaussianBlur(d * a, (0, 0), 6) * cv2.GaussianBlur(a, (0, 0), 2)
    return np.clip(d / d.max() * 255, 0, 255).astype(np.uint8)


def decontaminate(rgba):
    """Replace red-wall spill on the left edge with nearby interior colour."""
    rgb, a = rgba[..., :3], rgba[..., 3]
    solid = a > 200
    inner = ndimage.binary_erosion(solid, iterations=7)
    _, (iy, ix) = ndimage.distance_transform_edt(~inner, return_indices=True)
    fill = rgb[iy, ix]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    hue, sat = hsv[..., 0], hsv[..., 1]
    red = ((hue <= 8) | (hue >= 165)) & (sat > 110)
    h, w = a.shape
    cols = np.arange(w)[None, :]
    centre = np.array([np.median(np.nonzero(r)[0]) if r.any() else w / 2 for r in solid])[:, None]
    zone = (cols < centre) & (np.arange(h)[:, None] < int(h * 0.62))  # left shoulder and arm
    band = (a > 0) & ~inner & zone
    spill = band & (red | (a < 230))
    weight = cv2.GaussianBlur(spill.astype(np.float32), (0, 0), 0.8)[..., None]
    rgba[..., :3] = np.clip(rgb * (1 - weight) + fill * weight, 0, 255).astype(np.uint8)
    return rgba


def seated():
    # crop above the foreground cup and marble tabletop
    rgba = matte(crop(load("pic-1.jpg"), 0, 0, 1, 0.853))
    rgba[..., :3] = grade(rgba[..., :3])
    rgba = trim(rgba, bottom=False)
    rgba = fit_height(rgba, min(1400, rgba.shape[0]))
    depth = depth_map(rgba)
    save_pair(rgba, "aaliyan-seated-cutout")
    save(depth, "aaliyan-seated-depth.png")


def standing():
    rgba = matte(crop(load("pic-6.jpeg"), 0.17, 0.43, 0.43, 0.93))
    # smooth the stair-stepped matte below the hair (wall shadow confuses the model)
    ys = np.nonzero(rgba[..., 3])[0]
    y = ys.min() + int(0.17 * (ys.max() - ys.min()))
    smooth = cv2.GaussianBlur(cv2.medianBlur(rgba[..., 3], 15), (0, 0), 2.0).astype(np.float32)
    rgba[y:, :, 3] = np.clip((smooth[y:] - 128) * 2.2 + 128, 0, 255).astype(np.uint8)
    rgba = decontaminate(rgba)
    rgba[..., :3] = grade(rgba[..., :3], 2.0)
    rgba = trim(rgba, pad=16)
    save_pair(fit_height(rgba, min(1500, rgba.shape[0])), "aaliyan-standing-cutout")


def overlook():
    rgb = load("pic-3.jpeg")
    h, w = rgb.shape[:2]
    rgba = matte(rgb)

    # railing: top bar of the handrail, keyed as a band across the frame
    rail = np.zeros((h, w), np.uint8)
    pts = np.array([[0, 0.767], [1, 0.749], [1, 0.791], [0, 0.812]]) * [w, h]
    cv2.fillPoly(rail, [pts.astype(np.int32)], 255, cv2.LINE_AA)
    cut = rgba.copy()
    cut[..., :3] = np.where((rgba[..., 3:] > 0), rgba[..., :3], rgb)
    cut[..., 3] = np.maximum(rgba[..., 3], rail)

    cut = cut[int(np.nonzero(rgba[..., 3].max(axis=1) > 128)[0].min()) - 24:, :]
    cut = fit_height(cut, 1200)
    col = cut[..., :3]
    smooth = cv2.bilateralFilter(col, 7, 30, 5)
    sharp = cv2.addWeighted(smooth, 1.35, cv2.GaussianBlur(smooth, (0, 0), 1.4), -0.35, 0)
    cut[..., :3] = grade(sharp, 3.0)
    save_pair(cut, "aaliyan-overlook-cutout")

    # background plate: inpaint subject at half size, then bokeh and darken
    small = cv2.resize(rgb, (w // 2, h // 2), interpolation=cv2.INTER_AREA)
    mask = cv2.resize((rgba[..., 3] > 8).astype(np.uint8) * 255, (w // 2, h // 2))
    mask = cv2.dilate((mask > 0).astype(np.uint8) * 255, np.ones((25, 25), np.uint8))
    filled = cv2.inpaint(small, mask, 12, cv2.INPAINT_TELEA)
    soft_mask = cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), 14)[..., None]
    soft_mask = np.maximum(soft_mask, (mask > 0)[..., None].astype(np.float32))
    filled = filled * (1 - soft_mask) + cv2.GaussianBlur(filled, (0, 0), 16) * soft_mask
    plate = cv2.resize(filled.astype(np.uint8), (w, h), interpolation=cv2.INTER_CUBIC)
    plate = cv2.GaussianBlur(plate, (0, 0), 4).astype(np.float32) * 0.68
    save(grade(np.clip(plate, 0, 255).astype(np.uint8), 2.5), "islamabad-night-plate.webp")


def contacts():
    frames = [("pic-1.jpg", None), ("pic-2.jpeg", None), ("pic-3.jpeg", None),
              ("pic-5.jpeg", None), ("pic-6.jpeg", None),
              ("pic-7.jpeg", (0.22, 0.34, 0.65, 0.93))]  # excludes doorway bystander
    for i, (name, box) in enumerate(frames, 1):
        a = load(name)
        if box:
            a = crop(a, *box)
        h, w = a.shape[:2]
        save(fit_height(a, round(h * 720 / w)), f"contact-{i:02d}.webp", quality=82)


def verify():
    names = [f"aaliyan-{s}-cutout.{e}" for s in ("seated", "standing", "overlook")
             for e in ("png", "webp")]
    names += ["aaliyan-seated-depth.png", "islamabad-night-plate.webp"]
    names += [f"contact-{i:02d}.webp" for i in range(1, 7)]
    for n in names:
        assert (OUT / n).is_file(), f"missing {n}"
    sizes = {}
    for p in sorted(OUT.iterdir()):
        with Image.open(p) as im:
            im.load()
            assert len(im.getexif()) == 0, f"EXIF in {p.name}"
            leaked = {"exif", "icc_profile", "xmp", "XML:com.adobe.xmp"} & set(im.info)
            assert not leaked, f"{leaked} in {p.name}"
            sizes[p.name] = im.size
            line = f"{p.name:32} {im.size[0]}x{im.size[1]} {p.stat().st_size / 1024:8.1f} KB"
            if p.name.endswith("-cutout.png"):
                alpha = np.array(im)[..., 3]
                assert alpha.min() == 0 and alpha.max() == 255, f"alpha range {p.name}"
                line += (f"  alpha 0={np.mean(alpha == 0):.0%} 255={np.mean(alpha == 255):.0%}")
            print(line)
    assert sizes["aaliyan-seated-depth.png"] == sizes["aaliyan-seated-cutout.png"]
    print(f"OK: {len(names)} files, alpha and metadata checks passed")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for step in (seated, standing, overlook, contacts, verify):
        step()
