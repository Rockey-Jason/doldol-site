#!/usr/bin/env python3
"""Generate and validate PWA launcher icon files from the approved original site icon.

Both the manifest filenames and the older committed aliases are written from
the same approved source. Keeping all four files in the repository ensures
both the GitHub Actions Pages artifact and the branch-based Pages fallback
serve identical, decodable PNGs.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "rockeysite-icon-3.png"
OUTPUTS = {
    192: (
        ROOT / "pwa-icons" / "rockeysite-icon-192.png",
        ROOT / "pwa-icons" / "icon-192.png",
    ),
    512: (
        ROOT / "pwa-icons" / "rockeysite-icon-512.png",
        ROOT / "pwa-icons" / "icon-512.png",
    ),
}


def validate_png(path: Path, size: int) -> None:
    with Image.open(path) as check:
        check.verify()
    with Image.open(path) as check:
        if check.size != (size, size) or check.format != "PNG":
            raise SystemExit(f"Generated PWA icon failed validation: {path}")
        check.load()


def main() -> None:
    if not SOURCE.is_file():
        raise SystemExit(f"Missing approved PWA source artwork: {SOURCE}")

    with Image.open(SOURCE) as original:
        if original.format != "PNG":
            raise SystemExit(f"Expected a PNG source image, got {original.format!r}")
        if original.width != original.height:
            raise SystemExit(
                f"PWA source artwork must be square: {original.width}x{original.height}"
            )
        if original.width < 512:
            raise SystemExit(
                f"PWA source artwork must be at least 512px: {original.width}x{original.height}"
            )

        source = original.convert("RGBA")
        for size, destinations in OUTPUTS.items():
            resized = source.resize((size, size), Image.Resampling.LANCZOS)
            for destination in destinations:
                destination.parent.mkdir(parents=True, exist_ok=True)
                resized.save(destination, format="PNG", optimize=True)
                validate_png(destination, size)
                print(f"Generated {destination.relative_to(ROOT)} ({size}x{size})")


if __name__ == "__main__":
    main()
