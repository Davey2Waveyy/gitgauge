import os
from PIL import Image, ImageDraw

bg_color = (13, 17, 23)

img_path = r'C:\Users\dodgi\.gemini\antigravity\brain\ff47eb78-e913-421b-9fc9-8f1ba760fc94\media__1777155055911.jpg'
img = Image.open(img_path).convert('L')
pixels = img.load()
w, h = img.size
left = w; right = 0; top = h; bottom = 0
for y in range(h):
    for x in range(w):
        if pixels[x, y] > 128:
            if x < left: left = x
            if x > right: right = x
            if y < top: top = y
            if y > bottom: bottom = y

img_rgba = Image.open(img_path).convert('RGBA')
img_cropped = img_rgba.crop((left, top, right, bottom))
cw, ch = img_cropped.size
size = max(cw, ch)
img_sq = Image.new('RGBA', (size, size), (0,0,0,0))
img_sq.paste(img_cropped, ((size - cw) // 2, (size - ch) // 2))

mask = Image.new('L', (size, size), 0)
draw = ImageDraw.Draw(mask)
draw.ellipse((0, 0, size, size), fill=255)
img_sq.putalpha(mask)

out_dir = r'C:\Users\dodgi\Chrome Extensions\GitGauge v1\promo_assets'
os.makedirs(out_dir, exist_ok=True)

# Store icon (128x128, with alpha)
icon128 = img_sq.resize((128, 128), Image.Resampling.LANCZOS)
icon128.save(os.path.join(out_dir, 'store_icon_128x128.png'))

# Small promo (440x280, RGB no alpha)
small = Image.new('RGB', (440, 280), bg_color)
logo_size_s = 200
logo_s = img_sq.resize((logo_size_s, logo_size_s), Image.Resampling.LANCZOS)
small.paste(logo_s, ((440 - logo_size_s) // 2, (280 - logo_size_s) // 2), logo_s)
small.save(os.path.join(out_dir, 'small_promo_440x280.png'))

# Marquee promo (1400x560, RGB no alpha)
marquee = Image.new('RGB', (1400, 560), bg_color)
logo_size_m = 400
logo_m = img_sq.resize((logo_size_m, logo_size_m), Image.Resampling.LANCZOS)
marquee.paste(logo_m, ((1400 - logo_size_m) // 2, (560 - logo_size_m) // 2), logo_m)
marquee.save(os.path.join(out_dir, 'marquee_promo_1400x560.png'))

print("All promotional assets created in promo_assets/ directory!")
