import json, struct, pathlib
root=pathlib.Path(__file__).resolve().parents[2]/"Web"/"assets"
b=(root/"clinic.glb").read_bytes()
magic,version,length=struct.unpack_from("<4sII",b)
assert (magic,version,length)==(b"glTF",2,len(b)),(magic,version,length)
n,typ=struct.unpack_from("<I4s",b,12)
assert typ==b"JSON"
g=json.loads(b[20:20+n])
assert len(g.get("nodes",[]))>50 and len(g.get("meshes",[]))>20
assert all("uri" not in x for x in g.get("buffers",[]))
views=json.loads((root/"clinic-views.json").read_text())
assert len(views)==2
for v in views:
 assert (root/v["image"]).read_bytes()[:8]==b"\x89PNG\r\n\x1a\n"
 assert len(v["anchors"])==4 and all(0<=u<=1 and 0<=w<=1 for u,w in v["anchors"])
assert (root/"clinic.blend").stat().st_size>10000
tri=0
for mesh in g["meshes"]:
 for p in mesh["primitives"]:
  if p.get("mode",4)==4:
   tri+=g["accessors"][p["indices"]]["count"]//3 if "indices" in p else g["accessors"][p["attributes"]["POSITION"]]["count"]//3
print("GLB verified:",len(g["nodes"]),"nodes;",len(g["meshes"]),"meshes;",tri,"mesh triangles; two PNG views; no external buffers")
