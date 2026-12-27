"""Self-contained WebGL2 and CPU character model viewer (private, no CDN)."""
import base64
import pathlib
import sys

ROOT=pathlib.Path(__file__).resolve().parents[1]/"Web"
html=(ROOT/"characters.html").read_text(encoding="utf-8")
cpu=(ROOT/"character-cpu.js").read_text(encoding="utf-8")
assert "</script" not in cpu.lower()
html=html.replace('<script src="character-cpu.js"></script>',"<script>\n"+cpu+"\n</script>")
source=(ROOT/"character-viewer.js").read_text(encoding="utf-8")
assert "</script" not in source.lower()
for name in ["ming","meiling","chen","lin","chang"]:
    for ext,mime in [("glb","model/gltf-binary"),("png","image/png")]:
        relative=f"assets/characters/{name}.{ext}"
        assert relative in source,relative
        source=source.replace(relative,f"data:{mime};base64,"+base64.b64encode((ROOT/relative).read_bytes()).decode("ascii"))
html=html.replace('<script src="character-viewer.js"></script>',"<script>\n"+source+"\n</script>")
assert "assets/characters/" not in html
target=pathlib.Path(sys.argv[1])
target.write_text(html,encoding="utf-8")
print(target,target.stat().st_size,"bytes")
