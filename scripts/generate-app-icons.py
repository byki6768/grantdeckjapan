"""Build centered square PWA icons from the GrantDeck glass emblem."""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
CANDIDATES = [
    Path(
        r"C:\Users\HS Kim\.cursor\projects\c-Users-HS-Kim-Desktop-MyProjectSZN2-grantDeckjapan\assets\App_icon-4fa332d0-a877-475f-ba31-52aefdc6826c.png"
    ),
    ROOT / "public" / "icons" / "icon-reference.png",
    ROOT / "public" / "icons" / "icon-source.png",
]
OUT_DIR = ROOT / "public" / "icons"
APP_DIR = ROOT / "src" / "app"

# Margin around the glass emblem inside the final square (fraction of side).
# ~0.14 keeps adaptive-icon safe zone comfortable on Android.
SUBJECT_MARGIN = 0.14


def resolve_source() -> Path:
    for path in CANDIDATES:
        if path.exists():
            return path
    raise SystemExit("No source icon found")


def glass_mask(arr: np.ndarray) -> np.ndarray:
    rgb = arr[:, :, :3].astype(np.float32)
    alpha = arr[:, :, 3]
    luma = 0.2126 * rgb[:, :, 0] + 0.7152 * rgb[:, :, 1] + 0.0722 * rgb[:, :, 2]
    return (alpha > 40) & (luma > 115)


def glass_bbox(im: Image.Image) -> tuple[int, int, int, int]:
    arr = np.array(im.convert("RGBA"))
    ys, xs = np.where(glass_mask(arr))
    if len(xs) < 200:
        raise SystemExit("Could not locate glass emblem in source")
    x0, x1 = np.percentile(xs, [1.2, 98.8])
    y0, y1 = np.percentile(ys, [1.2, 98.8])
    # Expand slightly so soft glow / gold ring is not clipped
    pad = int(round(0.04 * max(x1 - x0, y1 - y0)))
    return (
        max(0, int(x0) - pad),
        max(0, int(y0) - pad),
        min(im.width, int(x1) + 1 + pad),
        min(im.height, int(y1) + 1 + pad),
    )


def sample_corners(im: Image.Image) -> tuple[tuple[int, int, int], tuple[int, int, int]]:
    arr = np.array(im.convert("RGBA"))
    h, w = arr.shape[:2]

    def avg(y0: int, y1: int, x0: int, x1: int) -> tuple[int, int, int]:
        patch = arr[y0:y1, x0:x1, :3].reshape(-1, 3)
        return tuple(int(v) for v in patch.mean(axis=0))

    tl = avg(0, max(1, h // 8), 0, max(1, w // 8))
    br = avg(h - max(1, h // 8), h, w - max(1, w // 8), w)
    return tl, br


def make_gradient(size: int, tl: tuple[int, int, int], br: tuple[int, int, int]) -> Image.Image:
    """Diagonal plate gradient matching the source icon mood."""
    yy, xx = np.mgrid[0:size, 0:size]
    t = ((xx + yy) / 2) / max(size - 1, 1)
    t = t[..., None]
    tl_a = np.array(tl, dtype=np.float32)
    br_a = np.array(br, dtype=np.float32)
    rgb = (tl_a * (1 - t) + br_a * t).astype(np.uint8)
    alpha = np.full((size, size, 1), 255, dtype=np.uint8)
    return Image.fromarray(np.concatenate([rgb, alpha], axis=2), "RGBA")


def compose_master(src: Image.Image, size: int = 1024) -> Image.Image:
    """Place the glass emblem dead-center on a fresh gradient plate."""
    box = glass_bbox(src)
    print(f"glass crop: {box} size=({box[2] - box[0]}x{box[3] - box[1]})")
    emblem = src.crop(box)

    tl, br = sample_corners(src)
    # Darken slightly so plate reads like the original squircle fill
    tl = tuple(max(0, int(c * 0.85)) for c in tl)  # type: ignore[misc]
    br = tuple(max(0, int(c * 0.9)) for c in br)  # type: ignore[misc]
    plate = make_gradient(size, tl, br)

    inner = int(round(size * (1 - 2 * SUBJECT_MARGIN)))
    emblem_sq = Image.new("RGBA", (max(emblem.width, emblem.height),) * 2, (0, 0, 0, 0))
    emblem_sq.paste(
        emblem,
        ((emblem_sq.width - emblem.width) // 2, (emblem_sq.height - emblem.height) // 2),
        emblem,
    )
    emblem_sq = emblem_sq.resize((inner, inner), Image.Resampling.LANCZOS)

    # Soft contact shadow under the glass for depth (centered with emblem)
    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    inset = int(size * SUBJECT_MARGIN) + inner // 8
    sd.ellipse(
        [inset, inset + inner // 10, size - inset, size - inset + inner // 12],
        fill=(0, 0, 0, 55),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=size // 28))
    plate = Image.alpha_composite(plate, shadow)

    # Isometric glass has more mass on the left; nudge right so it *reads* centered.
    ox = (size - inner) // 2 + int(round(size * 0.035))
    oy = (size - inner) // 2
    plate.paste(emblem_sq, (ox, oy), emblem_sq)
    return plate


def make_any(master: Image.Image, size: int) -> Image.Image:
    return master.resize((size, size), Image.Resampling.LANCZOS)


def make_maskable(master: Image.Image, size: int) -> Image.Image:
    """Full-bleed; master already keeps emblem inside the safe zone."""
    return master.resize((size, size), Image.Resampling.LANCZOS)


def flatten(im: Image.Image, bg: tuple[int, int, int] = (8, 28, 32)) -> Image.Image:
    base = Image.new("RGBA", im.size, (*bg, 255))
    return Image.alpha_composite(base, im.convert("RGBA"))


def report_center(label: str, im: Image.Image) -> None:
    arr = np.array(im.convert("RGBA"))
    ys, xs = np.where(glass_mask(arr))
    if len(xs) == 0:
        print(f"{label}: no glass detected")
        return
    x0, x1 = np.percentile(xs, [2, 98])
    y0, y1 = np.percentile(ys, [2, 98])
    print(
        f"{label}: box mid=({(x0 + x1) / 2:.1f},{(y0 + y1) / 2:.1f}) "
        f"canvas=({im.width / 2:.1f},{im.height / 2:.1f}) "
        f"pads L/R={int(x0)}/{im.width - int(x1)} T/B={int(y0)}/{im.height - int(y1)}"
    )


def main() -> None:
    src_path = resolve_source()
    print(f"source: {src_path}")
    src = Image.open(src_path).convert("RGBA")
    master = compose_master(src, size=1024)
    report_center("master", master)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    master.save(OUT_DIR / "icon-source.png", optimize=True)

    any_512 = make_any(master, 512)
    any_192 = make_any(master, 192)
    mask_512 = make_maskable(master, 512)
    mask_192 = make_maskable(master, 192)

    any_512.save(OUT_DIR / "icon-512.png", optimize=True)
    any_192.save(OUT_DIR / "icon-192.png", optimize=True)
    mask_512.save(OUT_DIR / "icon-maskable-512.png", optimize=True)
    mask_192.save(OUT_DIR / "icon-maskable-192.png", optimize=True)
    any_512.save(OUT_DIR / "app-icon.png", optimize=True)

    apple = flatten(make_any(master, 180))
    apple.convert("RGB").save(OUT_DIR / "apple-touch-icon.png", optimize=True)
    apple.convert("RGB").save(APP_DIR / "apple-icon.png", optimize=True)
    any_512.save(APP_DIR / "icon.png", optimize=True)

    for size in (32, 48):
        flatten(make_any(master, size)).save(OUT_DIR / f"favicon-{size}.png", optimize=True)

    flatten(make_any(master, 64)).save(
        APP_DIR / "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48)],
    )

    report_center("icon-512", any_512)
    report_center("maskable-512", mask_512)


if __name__ == "__main__":
    main()
