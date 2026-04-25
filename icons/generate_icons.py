"""
GitGauge Icon Generator
Run once from the icons/ folder: python3 generate_icons.py
Requires: pip install Pillow
"""

import math, sys
try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    sys.exit("Install Pillow first:  pip install Pillow")

def draw_icon(size):
    img  = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    cx = cy = size / 2

    # Background circle
    pad = size * 0.04
    draw.ellipse([pad, pad, size - pad, size - pad], fill=(13, 17, 23, 255))

    # Gauge arc (draw as a series of small strokes because PIL lacks arc stroke width)
    arc_r   = size * 0.34
    lw      = max(2, int(size * 0.10))
    box_bg  = [cx - arc_r, cy - arc_r, cx + arc_r, cy + arc_r]

    # Background arc track (270°, start 225 → end -45)
    draw.arc(box_bg, start=225, end=-45, fill=(28, 33, 40, 255), width=lw + 2)

    # Score fill (score 3.8 → 70 % of 270° = 189°)
    sweep    = (3.8 - 1) / 4 * 270        # 189°
    score_end = 225 - sweep               # 36°  (clockwise = decreasing angle)

    # PIL arc goes counter-clockwise in standard coords, but images are y-down.
    # PIL's arc(start, end): draws CCW from start to end in screen coords
    # For a CW arc from 225° to 36°, in PIL (y-down) screen coords:
    #   angles are measured from 3 o'clock going CW (i.e. standard screen angle)
    #   so 225° in PIL = lower-left, sweeping to 36° (upper-right area)
    # Gradient colour: rough interpolation across stops
    steps = max(60, int(sweep))
    for i in range(steps):
        t      = i / steps
        # Colour gradient: red→orange→yellow→green
        if t < 0.33:
            u = t / 0.33
            r = int(248 * (1-u) + 227 * u)
            g = int(81  * (1-u) + 179 * u)
            b = int(73  * (1-u) + 65  * u)
        elif t < 0.66:
            u = (t - 0.33) / 0.33
            r = int(227 * (1-u) + 63  * u)
            g = int(179 * (1-u) + 185 * u)
            b = int(65  * (1-u) + 80  * u)
        else:
            r, g, b = 63, 185, 80

        seg_start = 225 - (i / steps) * sweep
        seg_end   = 225 - ((i + 1) / steps) * sweep
        draw.arc(box_bg, start=seg_start, end=seg_end,
                 fill=(r, g, b, 255), width=lw)

    # Center dot
    dr  = max(2, int(size * 0.07))
    dot = [cx - dr, cy - dr, cx + dr, cy + dr]
    draw.ellipse(dot, fill=(88, 166, 255, 255))

    # "GG" label for larger icons
    if size >= 48:
        fs = max(8, int(size * 0.19))
        try:
            font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", fs)
        except Exception:
            try:
                font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", fs)
            except Exception:
                font = ImageFont.load_default()
        draw.text((cx, cy), "GG", font=font, fill=(88, 166, 255, 180), anchor="mm")

    return img


for size in [16, 48, 128]:
    icon = draw_icon(size)
    path = f"icon{size}.png"
    icon.save(path, "PNG")
    print(f"Saved {path}")

print("Done — move the PNGs into the icons/ folder if you ran this elsewhere.")
