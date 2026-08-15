#!/usr/bin/env python3
"""
resize-product-images.py
-------------------------
Generates smaller -480w / -800w variants of every product photo, so the
shop/home grid can request an appropriately-sized image instead of the
full-resolution original (fixes the SEO checkup's "Responsive Image" /
oversized-image flags — see app.js's productPhotoSrcset()).

USAGE
  1. Install Pillow once:  pip install Pillow
  2. Run from your project root (the folder containing "images/"):
       python3 resize-product-images.py
  3. Commit/deploy the new files it creates alongside the originals —
     no other change needed, app.js already points at these filenames.

WHAT IT DOES
  For every images/products/<category>/<slug>.webp:
    - writes <slug>-480w.webp  (resized to 480px on the long edge)
    - writes <slug>-800w.webp  (resized to 800px on the long edge)
  Skips a file if it's already narrower than the target width (no point
  upscaling), and skips regenerating a variant that already exists and is
  newer than the source, so re-running after adding a few new products is
  fast and won't redo the whole catalog.
"""
import os
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    raise SystemExit("Pillow is required: pip install Pillow")

PRODUCTS_DIR = Path("images/products")
WIDTHS = [480, 800]
# WebP quality for the resized variants. 80 is a good balance of size vs.
# sharpness for product photography; raise toward 90 if you see banding.
QUALITY = 80


def variant_path(src: Path, width: int) -> Path:
    return src.with_name(f"{src.stem}-{width}w{src.suffix}")


def needs_regen(src: Path, dst: Path) -> bool:
    if not dst.exists():
        return True
    return src.stat().st_mtime > dst.stat().st_mtime


def process(src: Path) -> None:
    with Image.open(src) as img:
        orig_w, orig_h = img.size
        for width in WIDTHS:
            dst = variant_path(src, width)
            if orig_w <= width:
                # Source is already this small or smaller — nothing to do,
                # and app.js's srcset already falls back to the full-size
                # original for any width the resized set doesn't cover.
                continue
            if not needs_regen(src, dst):
                continue
            ratio = width / orig_w
            new_size = (width, max(1, round(orig_h * ratio)))
            resized = img.convert("RGB") if img.mode in ("P", "CMYK") else img
            resized = resized.resize(new_size, Image.LANCZOS)
            resized.save(dst, "WEBP", quality=QUALITY, method=6)
            print(f"  wrote {dst} ({new_size[0]}x{new_size[1]})")


def main() -> None:
    if not PRODUCTS_DIR.is_dir():
        raise SystemExit(f"Can't find {PRODUCTS_DIR} — run this from your project root.")

    sources = sorted(PRODUCTS_DIR.rglob("*.webp"))
    # Skip files that are themselves already a -480w/-800w variant, in case
    # this script is re-run over a folder that already has them.
    sources = [p for p in sources if not p.stem.endswith(("-480w", "-800w"))]

    if not sources:
        print("No product .webp files found under images/products/.")
        return

    print(f"Found {len(sources)} product photos. Generating resized variants...")
    for src in sources:
        process(src)
    print("Done.")


if __name__ == "__main__":
    main()
