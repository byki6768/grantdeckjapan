"""Crop GrantDeck icon art into proper square PWA icons (any + maskable)."""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
CANDIDATES = [
    Path(
        r"C:\Users\HS Kim\.cursor\projects\c-Users-HS-Kim-Desktop-MyProjectSZN2-grantDeckjapan\assets\210_grantDeck_App_icon-64e29b16-893b-4841-a94e-37cce4d3d56a.png"
    ),
    ROOT / "public" / "icons" / "icon-source.png",
    ROOT / "public" / "icons" / "app-icon.png",
]
OUT_DIR = ROOT / "public" / "icons"
APP_DIR = ROOT / "src" / "app"


def content_bbox(im: Image.Image, alpha_thresh: int = 12) -> tuple[int, int, int, int]:
    """Prefer opaque pixels; fall back to non-near-black RGB."""
    arr = np.array(im.convert("RGBA"))
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > alpha_thresh)
    if len(xs) == 0:
        rgb = arr[:, :, :3].astype(np.int16)
        lit = rgb.max(axis=2) > 12
        ys, xs = np.where(lit)
    if len(xs) == 0:
        raise SystemExit("No visible content found in source icon")
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def resolve_source() -> Path:
    for path in CANDIDATES:
        if path.exists():
            return path
    raise SystemExit("No source icon found")


def make_square_any(cropped: Image.Image, size: int) -> Image.Image:
    """Square icon with transparent corners outside the squircle art."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    fitted = cropped.copy()
    fitted.thumbnail((size, size), Image.Resampling.LANCZOS)
    ox = (size - fitted.width) // 2
    oy = (size - fitted.height) // 2
    canvas.paste(fitted, (ox, oy), fitted)
    return canvas


def sample_edge_color(cropped: Image.Image) -> tuple[int, int, int]:
    """Pick a dark fill from near the icon edge (avoid pure black letterbox)."""
    arr = np.array(cropped.convert("RGBA"))
    h, w = arr.shape[:2]
    samples = []
    for y, x in [
        (h // 8, w // 8),
        (h // 8, w * 7 // 8),
        (h * 7 // 8, w // 8),
        (h * 7 // 8, w * 7 // 8),
        (h // 2, w // 10),
        (h // 2, w * 9 // 10),
    ]:
        r, g, b, a = arr[y, x]
        if a > 200 and (r + g + b) > 20:
            samples.append((int(r), int(g), int(b)))
    if not samples:
        return (8, 40, 36)
    return tuple(int(np.median(np.array(samples), axis=0)[i]) for i in range(3))  # type: ignore[return-value]


def make_maskable(cropped: Image.Image, size: int) -> Image.Image:
    """Full-bleed square; art scaled into ~72% safe zone over solid dark fill."""
    fill = sample_edge_color(cropped)
    canvas = Image.new("RGBA", (size, size), (*fill, 255))

    # Soft diagonal wash so maskable edges match the icon mood
    overlay = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for i in range(size):
        t = i / max(size - 1, 1)
        r = int(fill[0] * (1 - t) + 28 * t)
        g = int(fill[1] * (1 - t) + 12 * t)
        b = int(fill[2] * (1 - t) + 48 * t)
        draw.line([(i, 0), (i, size)], fill=(r, g, b, 90))
    canvas = Image.alpha_composite(canvas, overlay)

    safe = int(size * 0.72)
    art = cropped.copy()
    art.thumbnail((safe, safe), Image.Resampling.LANCZOS)
    ox = (size - art.width) // 2
    oy = (size - art.height) // 2
    canvas.paste(art, (ox, oy), art)
    return canvas.convert("RGBA")


def flatten_for_ico(im: Image.Image, bg: tuple[int, int, int] = (10, 36, 34)) -> Image.Image:
    base = Image.new("RGBA", im.size, (*bg, 255))
    return Image.alpha_composite(base, im.convert("RGBA"))


def main() -> None:
    src_path = resolve_source()
    print(f"source: {src_path}")
    src = Image.open(src_path).convert("RGBA")
    box = content_bbox(src)
    print(f"content bbox: {box}")
    cropped = src.crop(box)

    # Force square from the center of the visible art
    w, h = cropped.size
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    square_art = cropped.crop((left, top, left + side, top + side))
    print(f"square art: {square_art.size}")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Keep a repo-local master for reproducible regenerations
    square_art.save(OUT_DIR / "icon-source.png", optimize=True)

    any_512 = make_square_any(square_art, 512)
    any_192 = make_square_any(square_art, 192)
    mask_512 = make_maskable(square_art, 512)
    mask_192 = make_maskable(square_art, 192)

    any_512.save(OUT_DIR / "icon-512.png", optimize=True)
    any_192.save(OUT_DIR / "icon-192.png", optimize=True)
    mask_512.save(OUT_DIR / "icon-maskable-512.png", optimize=True)
    mask_192.save(OUT_DIR / "icon-maskable-192.png", optimize=True)

    # Keep legacy path updated so old manifest/cache still resolves to a square
    any_512.save(OUT_DIR / "app-icon.png", optimize=True)

    apple = make_square_any(square_art, 180)
    apple_flat = flatten_for_ico(apple)
    apple_flat.convert("RGB").save(OUT_DIR / "apple-touch-icon.png", optimize=True)
    apple_flat.convert("RGB").save(APP_DIR / "apple-icon.png", optimize=True)
    any_512.save(APP_DIR / "icon.png", optimize=True)

    for size in (32, 48):
        flatten_for_ico(make_square_any(square_art, size)).save(
            OUT_DIR / f"favicon-{size}.png",
            optimize=True,
        )

    fav = flatten_for_ico(make_square_any(square_art, 64))
    fav.save(
        APP_DIR / "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48)],
    )

    print("wrote:")
    for name in [
        "icon-512.png",
        "icon-192.png",
        "icon-maskable-512.png",
        "icon-maskable-192.png",
        "app-icon.png",
        "apple-touch-icon.png",
        "favicon-32.png",
        "favicon-48.png",
    ]:
        path = OUT_DIR / name
        with Image.open(path) as im:
            print(f"  {name}: {im.size} {im.mode} ({path.stat().st_size} bytes)")
    for name in ["icon.png", "apple-icon.png", "favicon.ico"]:
        path = APP_DIR / name
        print(f"  app/{name}: ({path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
