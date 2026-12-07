"""Generate WhatsApp-friendly OG share JPEGs (solid background, 1200x630)."""
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[1] / "public" / "images" / "adwiise-agent"
logo_path = root / "new-logo" / "adwiise-agent-logo-transparent.png"
out_wide = root / "og-share.jpg"
out_square = root / "og-share-square.jpg"

logo = Image.open(logo_path).convert("RGBA")


def compose(canvas_size: tuple[int, int], bg: tuple[int, int, int], max_logo_ratio: float = 0.78) -> Image.Image:
    canvas = Image.new("RGB", canvas_size, bg)
    max_w = int(canvas_size[0] * max_logo_ratio)
    max_h = int(canvas_size[1] * max_logo_ratio)
    scale = min(max_w / logo.width, max_h / logo.height)
    new_size = (max(1, int(logo.width * scale)), max(1, int(logo.height * scale)))
    resized = logo.resize(new_size, Image.Resampling.LANCZOS)
    x = (canvas_size[0] - resized.width) // 2
    y = (canvas_size[1] - resized.height) // 2
    canvas.paste(resized, (x, y), resized)
    return canvas


bg = (248, 250, 252)  # slate-50
compose((1200, 630), bg, 0.82).save(out_wide, "JPEG", quality=88, optimize=True, progressive=True)
compose((1200, 1200), bg, 0.72).save(out_square, "JPEG", quality=88, optimize=True, progressive=True)

print(f"wrote {out_wide} ({out_wide.stat().st_size} bytes)")
print(f"wrote {out_square} ({out_square.stat().st_size} bytes)")
