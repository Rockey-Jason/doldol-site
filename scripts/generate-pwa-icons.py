#!/usr/bin/env python3
"""Generate Chromium-required PWA icon sizes from the approved original site icon.

The original art remains the single source of truth. Generated variants are
written during CI before validation and Pages assembly; no alternate mascot
artwork is introduced.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "rockeysite-icon-3.png"
OUTPUTS = {
    192: ROOT / "pwa-icons" / "rockeysite-icon-192.png",
    512: ROOT / "pwa-icons" / "rockeysite-icon-512.png",
}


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
        for size, destination in OUTPUTS.items():
            destination.parent.mkdir(parents=True, exist_ok=True)
            resized = source.resize((size, size), Image.Resampling.LANCZOS)
            resized.save(destination, format="PNG", optimize=True)
            with Image.open(destination) as check:
                if check.size != (size, size) or check.format != "PNG":
                    raise SystemExit(f"Generated PWA icon failed validation: {destination}")
            print(f"Generated {destination.relative_to(ROOT)} ({size}x{size})")


if __name__ == "__main__":
    main()
