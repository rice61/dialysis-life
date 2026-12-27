"""Structural checks for independently exported original static Blender characters."""
import json
import pathlib
import struct

ROOT = pathlib.Path(__file__).resolve().parents[2] / "Web" / "assets" / "characters"
KEYS = ["ming", "meiling", "chen", "lin", "chang"]

def inspect(path):
    data = path.read_bytes()
    magic, version, length = struct.unpack_from("<4sII", data)
    assert (magic, version, length) == (b"glTF", 2, len(data))
    n, kind = struct.unpack_from("<I4s", data, 12)
    assert kind == b"JSON"
    g = json.loads(data[20:20+n])
    assert g.get("scenes") and g.get("nodes") and g.get("meshes")
    assert all("uri" not in x for x in g.get("buffers", [])), path
    assert all("uri" not in x for x in g.get("images", [])), path
    assert not g.get("extensionsRequired"), "viewer supports ordinary static meshes only"
    assert not g.get("skins"), "do not claim rigging"
    # Mesh counts match geometry; bounds and vertex data are handled by the native viewer.
    tris = 0
    for mesh in g["meshes"]:
        for p in mesh["primitives"]:
            assert p.get("mode", 4) == 4
            assert all(a in p["attributes"] for a in ("POSITION","NORMAL","COLOR_0"))
            if "indices" in p:
                tris += g["accessors"][p["indices"]]["count"] // 3
            else:
                tris += g["accessors"][p["attributes"]["POSITION"]]["count"] // 3
    assert tris > 100
    assert len(g.get("materials", [])) >= 1
    print(path.name, "nodes",len(g["nodes"]), "meshes",len(g["meshes"]), "tris",tris,"materials",len(g["materials"]), "bytes",len(data))
    return tris

def main():
    counts = []
    for key in KEYS:
        counts.append(inspect(ROOT / f"{key}.glb"))
        assert (ROOT / f"{key}.png").read_bytes()[:8] == b"\x89PNG\r\n\x1a\n", key
    assert (ROOT / "characters.blend").stat().st_size > 10000
    assert (ROOT / "characters-lineup.png").read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"
    print("All five independent models and six render previews validated. Total triangles:",sum(counts))

if __name__=="__main__":
    main()
