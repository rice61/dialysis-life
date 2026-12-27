"""Build a self-contained local development trial using original render assets only."""
import argparse
import base64
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1] / "Web"
MIME = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}

def build():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    def inline_script(match):
        path = ROOT / match.group(1)
        source = path.read_text(encoding="utf-8")
        if re.search(r"</script", source, re.I):
            raise ValueError(f"Unsafe inline script terminator: {path}")
        return "<script>\n" + source + "\n</script>"
    html = re.sub(r'<script src="([^"]+)"></script>', inline_script, html)
    for path in sorted((ROOT / "assets").rglob("*")):
        if not path.is_file() or path.suffix.lower() not in MIME:
            continue
        relative = path.relative_to(ROOT).as_posix()
        if relative in html:
            data_uri = f"data:{MIME[path.suffix.lower()]};base64," + base64.b64encode(path.read_bytes()).decode("ascii")
            html = html.replace(relative, data_uri)
    if re.search(r"assets/[^\s\"'<>]+\.(?:png|jpe?g|webp)", html, re.I):
        raise ValueError("Unembedded visual asset remains")
    return html

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=pathlib.Path)
    args = parser.parse_args()
    args.output.write_text(build(), encoding="utf-8")
    print(args.output, args.output.stat().st_size, "bytes")
