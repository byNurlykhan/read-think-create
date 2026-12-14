"""Generates PWA icons and the favicon with Pillow."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ICONS = ROOT / "public" / "icons"
ICONS.mkdir(parents=True, exist_ok=True)

BLUE = "#2F54EB"
BLUE_DARK = "#1D39C4"
AMBER = "#F5A524"
WHITE = "#FFFFFF"
SKY = "#AFC4FF"


def draw_icon(size: int, maskable: bool = False) -> Image.Image:
    scale = 4
    s = size * scale
    image = Image.new("RGBA", (s, s), BLUE)
    draw = ImageDraw.Draw(image)

    # Soft decorative circles
    if not maskable:
        draw.ellipse((-s * 0.25, -s * 0.2, s * 0.55, s * 0.6), fill=BLUE_DARK)
        draw.ellipse((s * 0.62, s * 0.7, s * 1.25, s * 1.3), fill="#2446D8")
    else:
        draw.rounded_rectangle((0, 0, s, s), radius=s * 0.18, fill=BLUE)

    # The motif stays inside the safe zone.
    pad = 0.21 if maskable else 0.18
    left = s * pad
    right = s * (1 - pad)
    cx = s / 2
    top = s * 0.28
    bottom = s * 0.78
    book_h = bottom - top
    mid = top + book_h * 0.56

    # Pages
    left_page = [
        (cx - s * 0.015, top + book_h * 0.08),
        (left, top),
        (left - s * 0.01, bottom - book_h * 0.08),
        (cx - s * 0.015, bottom),
    ]
    right_page = [
        (cx + s * 0.015, top + book_h * 0.08),
        (right, top),
        (right + s * 0.01, bottom - book_h * 0.08),
        (cx + s * 0.015, bottom),
    ]
    draw.polygon(left_page, fill=WHITE)
    draw.polygon(right_page, fill=WHITE)

    # Subtle page lines
    line_color = SKY
    for i in range(3):
        y = top + book_h * (0.28 + i * 0.15)
        draw.line(
            [(left + s * 0.07, y + s * 0.015), (cx - s * 0.055, y)],
            fill=line_color,
            width=max(2, int(s * 0.012)),
        )
        draw.line(
            [(cx + s * 0.055, y), (right - s * 0.07, y + s * 0.015)],
            fill=line_color,
            width=max(2, int(s * 0.012)),
        )

    # Spine
    draw.line(
        [(cx, top + book_h * 0.08), (cx, bottom)],
        fill=BLUE,
        width=max(3, int(s * 0.026)),
    )

    # Star / spark above the book
    star_cx, star_cy = cx, s * 0.18
    outer = s * 0.075
    inner = outer * 0.42
    import math

    points = []
    for i in range(8):
        angle = -math.pi / 2 + i * math.pi / 4
        radius = outer if i % 2 == 0 else inner
        points.append((star_cx + math.cos(angle) * radius, star_cy + math.sin(angle) * radius))
    draw.polygon(points, fill=AMBER)

    return image.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    for name, size, maskable in [
        ("icon-192.png", 192, False),
        ("icon-512.png", 512, False),
        ("maskable-512.png", 512, True),
        ("apple-touch-icon.png", 180, False),
    ]:
        draw_icon(size, maskable).convert("RGB").save(ICONS / name, optimize=True)
        print("created", name)

    favicon = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="18" fill="#2F54EB"/>
<circle cx="12" cy="10" r="18" fill="#1D39C4"/>
<path d="M32 24 16 20v28l16 4V24Zm0 0 16-4v28l-16 4V24Z" fill="#fff"/>
<path d="M32 24v28" stroke="#2F54EB" stroke-width="2.4"/>
<path d="M32 4l2.3 6.2L41 12l-5.2 3.4L36 22l-4-3.8-4 3.8 1.2-6.6L24 12l6.7-1.8L32 4Z" fill="#F5A524"/>
</svg>
"""
    (ROOT / "public" / "favicon.svg").write_text(favicon, encoding="utf-8")
    print("created favicon.svg")


if __name__ == "__main__":
    main()
