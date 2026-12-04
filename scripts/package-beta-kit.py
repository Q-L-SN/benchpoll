"""Verify the approved beta artwork and package the images, captions and post copy."""

from datetime import datetime
from io import BytesIO
from pathlib import Path
import json
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from PIL import Image, ImageChops, ImageDraw, ImageFont


root = Path(__file__).resolve().parents[1]
kit = root / "docs/beta-kit"
media = root / "public/assets/beta-20261129"
previews = root / "public/assets/share-cards-20261130-v2"
collection = kit / "share-previews"
sizes = {
    "profile-banner.png": (1500, 500),
    "share-card.png": (1200, 630),
    "coding-public.png": (1600, 1000),
    "coding-personal.png": (1600, 1100),
    "coding-mobile.png": (1080, 1350),
    "coding-evidence.png": (1080, 1350),
}

for filename, (width, height) in sizes.items():
    with Image.open(media / filename) as source:
        if source.format != "PNG" or source.size != (width, height):
            raise ValueError(f"Unexpected image format or dimensions in {filename}")
        image = source.convert("RGB")
    if filename == "share-card.png":
        # The background and hands run to the edges of these full-bleed images.
        continue
    background = Image.new("RGB", image.size, image.getpixel((0, 0)))
    content = ImageChops.difference(image, background).getbbox()
    if not content:
        raise ValueError(f"No artwork found in {filename}")
    left, top, right, bottom = content
    if min(left, width - right) < width / 10 or min(top, height - bottom) < height / 10:
        raise ValueError(f"Artwork enters the outer margin in {filename}")

for language in ("english", "chinese"):
    copy = (kit / f"{language}.md").read_text(encoding="utf-8")
    if any(filename not in copy for filename in sizes):
        raise ValueError(f"Missing image description in {language} copy")


def write_archive(destination, sources, timestamp):
    buffer = BytesIO()
    with ZipFile(buffer, "w") as archive:
        for source in sources:
            entry = ZipInfo(source.name, timestamp.timetuple()[:6])
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, source.read_bytes(), compress_type=ZIP_DEFLATED)
    destination.write_bytes(buffer.getvalue())
    print(f"Packed {len(sources)} files into {destination.name}")


cards = sorted(previews.glob("*.png"))
labels = [
    "Comic Ink", "Risograph", "Clay Animation", "Gouache", "Midnight Print",
    "Maple Workshop", "Frosted Acrylic", "Glazed Ceramic", "Machined Metal", "Stitched Felt",
    "Comic Apothecary", "The Alchemist", "Kitchen Wizard",
]
if [card.name[:2] for card in cards] != [f"{n:02d}" for n in range(1, len(labels) + 1)]:
    raise ValueError("Expected thirteen numbered share cards")
default_card = (media / "share-card.png").read_bytes()
if (root / "public/assets/benchpoll-social-si-20261102.png").read_bytes() != default_card:
    raise ValueError("The beta kit share card must match the website preview")

collection.mkdir(parents=True, exist_ok=True)
tile_width, tile_height = 576, 302
margin, gap, first_row, row_height = 28, 24, 62, 357
sheet_width = 2 * margin + 2 * tile_width + gap
potion_heading = first_row + 5 * row_height
potion_y = potion_heading + 48
potion_width = (sheet_width - 2 * (margin + gap)) // 3
potion_height = round(potion_width * 630 / 1200)
sheet = Image.new("RGB", (sheet_width, potion_y + potion_height + 52), "#f7f6f2")
draw = ImageDraw.Draw(sheet)
font_path = root / "public/assets/fonts/manrope.ttf"
heading_font = ImageFont.truetype(font_path, 28)
heading_font.set_variation_by_axes([720])
label_font = ImageFont.truetype(font_path, 20)
for col, text in enumerate(("Illustration", "Photographic style")):
    draw.text((margin + col * (tile_width + gap), 13), text, font=heading_font, fill="#262a27")
draw.text((margin, potion_heading), "Potion memes", font=heading_font, fill="#262a27")
for i, card in enumerate(cards):
    if i < 10:
        card_width, card_height = tile_width, tile_height
        x = margin + (i // 5) * (card_width + gap)
        y = first_row + (i % 5) * row_height
    else:
        card_width, card_height = potion_width, potion_height
        x = margin + (i - 10) * (card_width + gap)
        y = potion_y
    with Image.open(card) as source:
        if source.format != "PNG" or source.size != (1200, 630):
            raise ValueError(f"Invalid link preview: {card.name}")
        sheet.paste(source.convert("RGB").resize((card_width, card_height), Image.Resampling.LANCZOS), (x, y))
    draw.text((x, y + card_height + 7), f"{i + 1:02d}", font=label_font, fill="#a44827")
    draw.text((x + 40, y + card_height + 7), labels[i], font=label_font, fill="#262a27")
sheet.save(collection / "overview.jpg", quality=91, optimize=True)
write_archive(collection / "BenchPoll-Share-Previews.zip", cards, datetime(2026, 11, 30))

sources = [media / name for name in sizes] + [kit / name for name in ("english.md", "chinese.md", "capture.json")]
capture = json.loads((kit / "capture.json").read_text(encoding="utf-8"))
write_archive(kit / "BenchPoll-Beta-20261129.zip", sources, datetime.fromisoformat(capture["capturedAt"].replace("Z", "+00:00")))
