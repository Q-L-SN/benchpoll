"""Verify the approved beta artwork and package the images, captions and post copy."""

from datetime import datetime
from io import BytesIO
from pathlib import Path
import json
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from PIL import Image, ImageChops


root = Path(__file__).resolve().parents[1]
kit = root / "docs/beta-kit"
media = root / "public/assets/beta-20261129"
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

sources = [media / name for name in sizes] + [kit / name for name in ("english.md", "chinese.md", "capture.json")]
capture = json.loads((kit / "capture.json").read_text(encoding="utf-8"))
timestamp = datetime.fromisoformat(capture["capturedAt"].replace("Z", "+00:00"))
output = kit / "BenchPoll-Beta-20261129.zip"
buffer = BytesIO()
with ZipFile(buffer, "w") as archive:
    for source in sources:
        entry = ZipInfo(source.name, timestamp.timetuple()[:6])
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, source.read_bytes(), compress_type=ZIP_DEFLATED)
output.write_bytes(buffer.getvalue())
print(f"Checked {len(sizes)} image margins and packed {len(sources)} files into {output.name}")
