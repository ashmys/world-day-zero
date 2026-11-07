import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "Assets" / "icons"

PALETTE = {
    "currentColor": "#ffffff",
    "#000": "#ffffff",
    "#000000": "#ffffff",
    "black": "#ffffff",
}


def recolor(path: Path) -> int:
    text = path.read_text(encoding="utf-8")
    count = 0
    for attr in ("fill", "stroke", "stop-color", "color"):
        for old, new in PALETTE.items():
            for quote in ('"', "'"):
                pattern = attr + "=" + quote + old + quote
                if pattern in text:
                    count += text.count(pattern)
                    text = text.replace(pattern, attr + "=" + quote + new + quote)
    if count > 0:
        path.write_text(text, encoding="utf-8")
    return count


def main() -> int:
    total = 0
    files = 0
    for path in sorted(ROOT.rglob("*.svg")):
        n = recolor(path)
        if n > 0:
            files += 1
            total += n
            print(f"{path.name}: {n} replacements")
    print(f"done: {total} replacements in {files} files")
    return 0


if __name__ == "__main__":
    sys.exit(main())
