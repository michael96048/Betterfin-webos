#!/usr/bin/env python3
"""Resize and crop the Option 4 master splash into webOS icon sizes. No redrawing."""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MASTER = ROOT / "assets" / "branding" / "option4-chrome-blue-horizon-fin-master.png"
PUBLIC = ROOT / "public"


def main() -> None:
    master = Image.open(MASTER).convert("RGB")
    if master.size != (1920, 1080):
        raise SystemExit(f"Master artwork must be 1920x1080, got {master.size}")

    PUBLIC.mkdir(parents=True, exist_ok=True)
    master.save(PUBLIC / "splash.png", "PNG")

    fin = master.crop((430, 90, 1490, 680))
    side = max(fin.size)
    canvas = Image.new("RGB", (side, side), (0, 0, 0))
    canvas.paste(fin, ((side - fin.size[0]) // 2, (side - fin.size[1]) // 2))
    canvas.resize((80, 80), Image.Resampling.LANCZOS).save(PUBLIC / "icon.png", "PNG")
    canvas.resize((130, 130), Image.Resampling.LANCZOS).save(PUBLIC / "largeIcon.png", "PNG")
    canvas.resize((96, 96), Image.Resampling.LANCZOS).save(PUBLIC / "logo.png", "PNG")
    print("Wrote splash.png, icon.png, largeIcon.png, and logo.png from the master artwork.")


if __name__ == "__main__":
    main()
