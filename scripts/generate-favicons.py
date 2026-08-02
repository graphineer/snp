"""Build the square SH favicon set from the canonical horizontal wordmark."""

from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
SOURCE = ASSETS / "Dash_Logo.png"

# The first 280 x 169 pixels contain the firm's SH monogram and burgundy dot.
MARK_BOX = (0, 0, 280, 169)
SIZES = (16, 32, 48, 180, 192, 512)


def render(size: int) -> Image.Image:
    source = Image.open(SOURCE).convert("RGBA").crop(MARK_BOX)
    # The established favicon uses the monogram as a compact square signature.
    # Keep a quiet white field so the graphite and burgundy remain legible in
    # both light and dark browser chrome.
    canvas = Image.new("RGBA", (size, size), "white")
    padding = max(1, round(size * 0.065))
    inner = size - padding * 2
    mark = source.resize((inner, inner), Image.Resampling.LANCZOS)
    canvas.alpha_composite(mark, (padding, padding))
    return canvas


def main() -> None:
    rendered = {size: render(size) for size in SIZES}

    for size in (16, 32, 48, 192, 512):
        rendered[size].save(ASSETS / f"favicon-{size}.png", optimize=True)

    rendered[180].save(ASSETS / "apple-touch-icon.png", optimize=True)
    rendered[512].save(
        ROOT / "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48)],
    )


if __name__ == "__main__":
    main()
