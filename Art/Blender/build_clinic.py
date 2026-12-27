"""Original fictional clinic assets, Blender 4.x. No external files, API, patient data, or real machine controls."""
import bpy, math, sys, json, os
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

root=Path(__file__).resolve().parents[2]
args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
output=Path(args[0]).resolve() if args else root/"Web"/"assets"
output.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for col in list(bpy.data.collections):
 if not col.objects and col.name!="Collection":bpy.data.collections.remove(col)

def mat(name,h,rough=.65,metal=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*h,1);m.use_nodes=True
 bs=m.node_tree.nodes.get("Principled BSDF");bs.inputs["Base Color"].default_value=(*h,1);bs.inputs["Roughness"].default_value=rough;bs.inputs["Metallic"].default_value=metal
 return m
white=mat("Ivory shell",(.88,.84,.75)); wall=mat("Warm plaster",(.86,.81,.71));wood=mat("Honey oak",(.49,.29,.13));woodlight=mat("Light oak",(.69,.49,.27))
teal=mat("Sage upholstery",(.27,.39,.31));soft=mat("Soft sage upholstery",(.37,.50,.40));cream=mat("Cream upholstery",(.84,.75,.59),.82);dark=mat("Charcoal green",(.028,.09,.075));steel=mat("Painted metal",(.41,.49,.46),.43,.25);mint=mat("Frosted daylight",(.66,.78,.77),.33);sky=mat("Sky glass",(.64,.76,.81),.36);distant=mat("Soft far buildings",(.49,.58,.58));privacy=mat("Frosted privacy",(.69,.76,.69),.7);leaf=mat("Leaf",(.13,.34,.12));leaf2=mat("Leaf bright",(.35,.58,.19));clay=mat("Terracotta",(.66,.31,.21));linen=mat("Warm linen",(.91,.83,.68));floor=mat("Ivory floor",(.79,.73,.64));tilealt=mat("Quiet zone",(.71,.69,.59));tile2=mat("Stone variation",(.77,.72,.64));screen=mat("Decorative idle panel",(.055,.16,.16),.24);glow=mat("Status accent",(.35,.78,.52),.38);shadow=mat("Base seam",(.12,.19,.17));brass=mat("Muted gold",(.65,.46,.23),.38,.3)
assets=[]
def collection(name):
 c=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(c);return c
def move(o,c):
 for old in list(o.users_collection):old.objects.unlink(o)
 c.objects.link(o);assets.append(o)
def cube(name,loc,dim,m,c,bevel=.045,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler=rot;o.data.materials.append(m)
 if bevel:
  mod=o.modifiers.new("Soft edge","BEVEL");mod.width=bevel;mod.segments=3;mod.limit_method='ANGLE'
  mod=o.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
 move(o,c);return o
def cylinder(name,loc,r,depth,m,c,vertices=24,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=depth,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.data.materials.append(m)
 mod=o.modifiers.new("Rounded rim","BEVEL");mod.width=min(.025,r*.14);mod.segments=2
 for p in o.data.polygons:p.use_smooth=True
 move(o,c);return o
def sphere(name,loc,scale,m,c):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=loc);o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(m)
 for p in o.data.polygons:p.use_smooth=True
 move(o,c);return o

def rounded_slab(name,loc,dim,corner,m,c):
 # Rounded rectangular outline extruded in Z. Original geometry; efficient mobile mesh.
 w,d,h=dim; corner=min(corner,w/2-.001,d/2-.001); pts=[]
 for cx,cy,angle in [(w/2-corner,d/2-corner,0),(-w/2+corner,d/2-corner,90),(-w/2+corner,-d/2+corner,180),(w/2-corner,-d/2+corner,270)]:
  for n in range(7):
   a=math.radians(angle+n*15);pts.append((cx+corner*math.cos(a),cy+corner*math.sin(a)))
 k=len(pts); verts=[(x,y,z) for z in (-h/2,h/2) for x,y in pts]
 faces=[tuple(reversed(range(k))),tuple(range(k,k*2))]+[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]
 mesh=bpy.data.meshes.new(name+" mesh");mesh.from_pydata(verts,[],faces);mesh.update()
 ob=bpy.data.objects.new(name,mesh);c.objects.link(ob);ob.location=loc;mesh.materials.append(m);assets.append(ob)
 for poly in mesh.polygons:
  if len(poly.vertices)==4:poly.use_smooth=True
 mod=ob.modifiers.new("Rounded lip","BEVEL");mod.width=min(.025,h*.15);mod.segments=2
 mod=ob.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
 return ob

room=collection("Building shell")
cube("Raised foundation",(0,0,-.24),(12.1,8.7,.42),wall,room,.12)
cube("Floor layer",(0,0,-.025),(11.95,8.55,.12),floor,room,.02)
for ix in range(6):
 for iy in range(4):
  cube("Wide limestone tile",(ix*2-5,iy*2-3,.05),(1.989,1.989,.018),floor if (ix+2*iy)%5 else tile2,room,.004)
# low front lip, two tall back walls with glazing panels, not an actual clinic specification
cube("Rear wall",(0,4.24,1.55),(12.0,.20,3.0),wall,room,.045)
cube("Side wall",(-5.98,.1,1.55),(.20,8.3,3.0),wall,room,.045)
cube("Rear oak baseboard",(0,4.11,.19),(11.8,.095,.23),woodlight,room,.012)
cube("Side oak baseboard",(-5.85,0,.19),(.095,8.2,.23),woodlight,room,.012)
# Bright window wall. Neutral stylized landscape panels give depth without external imagery.
for index,x in enumerate([-4.30,-1.60,1.10,3.80]):
 cube("Pale oak window surround",(x,4.10,1.88),(2.47,.16,2.02),woodlight,room,.035)
 cube("Sky glazing",(x,3.99,1.88),(2.30,.055,1.84),sky,room,.01)
 for j in range(3):
  xx=x-.70+j*.66; ht=.29+.13*((index+j)%3)
  cube("Distant simplified silhouette",(xx,3.95,1.00+ht*.5),(.32,.035,ht),distant,room,.012)
 for j in range(2):
  sphere("Distant garden canopy",(x-.79+j*.38,3.92,1.13+.09*((j+index)%2)),(.20,.035,.19),leaf2,room)
 cube("Window centre mullion",(x,3.89,1.88),(.066,.07,1.87),white,room,.009)
 cube("Window upper transom",(x,3.89,2.45),(2.28,.07,.055),white,room,.009)
 cube("Window lower rail",(x,3.89,.97),(2.28,.09,.075),white,room,.009)
 cube("Window sill",(x,3.85,.89),(2.49,.30,.08),woodlight,room,.026)
 # Slim linen pilaster/cutaway curtain; open position only.
 cube("Linen curtain edge",(x-1.16,3.83,1.88),(.17,.12,1.96),linen,room,.035)
# Narrow cutaway header, keeping roof absent so game view remains readable.
cube("Oak header band",(0,4.11,2.98),(11.82,.18,.13),woodlight,room,.027)
# Acoustic slats, sign panel (fictional and blank for typography/UI overlay)
for y in [-2.8,-2.61,-2.42,-2.23,-2.04,-1.85]:
 cube("Oak acoustic slat",(-5.84,y,1.45),(.075,.10,2.18),woodlight,room,.01)
cube("Decorative art panel",(-5.80,.30,2.05),(.07,1.42,.92),linen,room,.04)
for i in range(3):
 sphere("Abstract artwork",(-5.74,-.12+i*.38,1.91+(.18 if i==1 else 0)),(.025,.19,.20),[clay,teal,brass][i],room)
# each station has separate collection, useful for Mac/GLB asset workflow
anchors=[]
stations=[(-3.7,-1.6),(1.65,-1.6),(-3.7,1.82),(1.65,1.82)]
for i,(x,y) in enumerate(stations,1):
 c=collection(f"Station {i:02d} original assets")
 p=lambda dx,dy,z:(x+dx,y+dy,z)
 cube("Quiet zone inset",p(.54,.05,.073),(3.68,2.91,.035),tilealt,c,.04)
 # Rounded non-operational lounge chair, upholstered sections and legs.
 cube("Chair plinth",p(0,.12,.21),(1.12,1.73,.16),steel,c,.08)
 for dx in [-.39,.39]:
  for dy in [-.51,.62]:
   sphere("Chair rolling base",p(dx,dy,.16),(.087,.081,.092),shadow,c)
 cube("Chair support",p(0,.17,.42),(.95,1.50,.37),cream,c,.09)
 cube("Seat cushion",p(0,-.12,.67),(1.08,.94,.30),cream,c,.14)
 cube("Calf cushion",p(0,-.77,.56),(1.03,.76,.19),cream,c,.085,(-.12,0,0))
 cube("Sage back shell",p(0,.59,1.13),(1.10,.24,1.11),teal,c,.12,(-.33,0,0))
 cube("Reclining back",p(0,.43,1.10),(1.02,.22,1.02),cream,c,.12,(-.33,0,0))
 cube("Head pillow",p(0,.53,1.60),(.72,.24,.34),cream,c,.10,(-.33,0,0))
 for dx in [-.65,.65]:
  cube("Arm support",p(dx,-.06,.57),(.10,.63,.46),steel,c,.03)
  cube("Padded armrest",p(dx,-.08,.87),(.28,1.13,.16),soft,c,.08)
 # Fictional unbranded assistance cabinet. No ports, settings, tubing, measurements, or actual operation.
 cube("Cabinet base",p(1.48,.42,.19),(.91,.83,.14),teal,c,.05)
 for dx in [1.18,1.77]:
  for dy in [.15,.69]:sphere("Cabinet wheel",p(dx,dy,.13),(.11,.095,.11),shadow,c)
 cube("Cabinet body",p(1.48,.42,.89),(.84,.74,1.30),white,c,.12)
 cube("Decorative lower front",p(1.48,.025,.73),(.66,.055,.54),cream,c,.06)
 cube("Sage side exterior",p(1.90,.42,.92),(.055,.60,1.08),soft,c,.05)
 cube("Idle display enclosure",p(1.48,.32,1.67),(.82,.48,.48),white,c,.08,(-.08,0,0))
 cube("Decorative inactive screen",p(1.48,.075,1.70),(.64,.075,.31),screen,c,.05)
 cube("Abstract status light",p(1.48,.03,1.69),(.16,.018,.045),glow,c,.01)
 # Side table
 rounded_slab("Oak bedside tray",p(-.96,.36,.72),(.56,.63,.07),.11,woodlight,c)
 cylinder("Table column",p(-.96,.36,.40),.052,.60,steel,c)
 cube("Tray foot",p(-.96,.36,.12),(.40,.46,.07),steel,c,.03)
 for xx in (-1.09,-.83):sphere("Tray wheel",p(xx,.36,.09),(.055,.055,.065),shadow,c)
 cube("Folded blanket",p(-.96,.36,.81),(.31,.36,.09),linen,c,.035)
 # Freestanding privacy partition: wood lower and frosted upper, cutaway for readable anchors.
 cube("Privacy lower",p(-1.46,.05,.47),(.11,1.31,.78),woodlight,c,.035)
 cube("Privacy upper",p(-1.46,.05,1.02),(.08,1.31,.39),privacy,c,.035)
 for yy in [-.62,.72]:
  cube("Privacy oak upright",p(-1.46,yy,.65),(.13,.08,1.25),wood,c,.018)
 cube("Privacy top trim",p(-1.46,.05,1.25),(.14,1.40,.07),woodlight,c,.018)
 anchors.append((x,y,1.95))
# center workstation and accessible waiting area
desk=collection("Nurse coordination desk")
rounded_slab("Desk recessed plinth",(0,.30,.16),(1.63,1.48,.16),.35,shadow,desk)
rounded_slab("Rounded oak receptionist body",(0,.30,.53),(1.88,1.72,.79),.38,woodlight,desk)
# Fine vertical fluting only on front straight edge for an economical visual detail.
for x in [-.55,-.39,-.23,-.07,.09,.25,.41,.57]:
 cube("Oak fine fluting",(x,-.574,.53),(.034,.036,.65),wood,desk,.008)
rounded_slab("Warm stone worktop",(0,.30,.96),(2.05,1.90,.13),.40,linen,desk)
cube("Workstation stand",(.15,.46,1.15),(.09,.11,.26),steel,desk,.02)
cube("Decorative desk screen",(.15,.50,1.39),(.77,.12,.47),dark,desk,.045)
cube("Keyboard block",(.15,.15,1.055),(.57,.22,.050),white,desk,.02)
cube("Notebook",(-.64,-.05,1.045),(.29,.38,.035),teal,desk,.012)
# Recessed low display shelf on rear wall beneath storage side.
store=collection("Storage and reception")
cube("Storage credenza",(4.65,3.25,.67),(1.55,1.42,1.12),woodlight,store,.075)
cube("Cabinet counter",(4.65,3.25,1.28),(1.65,1.50,.10),linen,store,.045)
for z in [.39,.91]:
 cube("Storage drawer",(4.65,2.51,z),(1.40,.09,.43),white,store,.035)
cube("Cabinet handle",(4.65,2.44,.91),(.36,.065,.045),brass,store,.018)
cube("Cabinet handle",(4.65,2.44,.39),(.36,.065,.045),brass,store,.018)
# Low shelf and bench at front edge
cube("Waiting bench base",(4.57,-3.03,.28),(2.00,.91,.31),wood,store,.07)
cube("Waiting bench cushion",(4.57,-3.03,.53),(1.96,.87,.23),soft,store,.10)
cube("Waiting bench back",(4.57,-2.66,.87),(1.96,.20,.70),teal,store,.10)
# Original non-clinical utility cart, empty storage bins, and companion stool.
cart=collection("Utility cart and companion furniture")
cx,cy=4.72,1.77
for dx in [-.27,.27]:
 for dy in [-.22,.22]:
  cylinder("Cart corner upright",(cx+dx,cy+dy,.72),.033,1.15,steel,cart,12)
  sphere("Cart caster",(cx+dx,cy+dy,.14),(.075,.075,.078),shadow,cart)
for z in [.32,.68,1.14]:
 rounded_slab("Cart shelf",(cx,cy,z),(.68,.56,.07),.07,white,cart)
for dx in [-.145,.145]:
 rounded_slab("Empty utility bin",(cx+dx,cy,.77),(.25,.39,.12),.055,soft if dx<0 else cream,cart)
cube("Cart drawer",(cx,cy,1.02),(.55,.45,.16),cream,cart,.045)
sx,sy=3.90,-.33
rounded_slab("Companion stool seat",(sx,sy,.57),(.54,.52,.12),.13,cream,cart)
for dx in [-.19,.19]:
 for dy in [-.18,.18]:cube("Companion stool leg",(sx+dx,sy+dy,.30),(.09,.09,.47),woodlight,cart,.016)

# plants with individual leaf clusters
plants=collection("Decorative plants")
for x,y,scale in [(-5.08,-3.46,1),(-5.04,3.51,1.16),(5.17,.33,.86)]:
 cylinder("Ceramic planter",(x,y,.35*scale),.34*scale,.58*scale,clay,plants)
 cylinder("Pot soil",(x,y,.66*scale),.29*scale,.04*scale,wood,plants)
 for j in range(7):
  a=j*2.399;rr=(.15+.05*(j%3))*scale;z=(.8+.13*j)*scale
  cylinder("Stem",(x+math.cos(a)*rr*.5,y+math.sin(a)*rr*.5,z*.5+.31*scale),.019*scale,z-.62*scale,leaf,plants,12)
  o=sphere("Leaf",(x+math.cos(a)*rr,y+math.sin(a)*rr,z),(.26*scale,.12*scale,.105*scale),leaf if j%2 else leaf2,plants);o.rotation_euler=(.25, .35,a)
# Small decorative planter on worktop (no clinical items).
cylinder("Desk ceramic planter",(-.64,.90,1.13),.14,.22,white,plants,16)
for j in range(5):
 a=j*2.399
 o=sphere("Desk plant leaf",(-.64+.11*math.cos(a),.90+.11*math.sin(a),1.31+.046*j),(.13,.06,.065),leaf if j%2 else leaf2,plants)
 o.rotation_euler=(.3,.4,a)
# render setup
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=64;scene.cycles.use_denoising=False;scene.cycles.adaptive_threshold=.04;scene.render.resolution_x=1100;scene.render.resolution_y=770;scene.render.resolution_percentage=100
scene.world.use_nodes=True;scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.58,.65,.67,1);scene.world.node_tree.nodes["Background"].inputs[1].default_value=.52
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=-0.48
scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
def area(name,loc,power,size,target,color):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=color;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
area("Soft daylight",(-3,-1,9),2100,6,(0,0,0),(1,.91,.77))
area("Window fill",(-1,3.3,6),1350,5,(0,0,1),(1,.96,.86))
area("Front bounce",(7,-6,5),450,7,(0,0,1),(1,.93,.85))
bpy.ops.object.light_add(type='SUN',location=(-2,4,5));sun=bpy.context.object;sun.name="Afternoon soft sun";sun.data.energy=.65;sun.data.angle=math.radians(15);sun.data.color=(1,.91,.77);sun.rotation_euler=(Vector((0,-2,0))-sun.location).to_track_quat('-Z','Y').to_euler()

bpy.ops.object.camera_add(location=(12,-17,13));cam=bpy.context.object;cam.name="Clinic camera";cam.data.type='ORTHO';cam.data.ortho_scale=16.8;scene.camera=cam
# export geometry only with materials, retaining Blender source for repeat work
bpy.ops.object.select_all(action='DESELECT')
for o in assets:o.select_set(True)
bpy.context.view_layer.objects.active=assets[0]
bpy.ops.export_scene.gltf(filepath=str(output/"clinic.glb"),export_format="GLB",use_selection=True,export_apply=True)
views=[]
for n,coords in enumerate([(12,-17,13),(6,-20,14)]):
 cam.location=coords;cam.rotation_euler=(Vector((0,0,1.02))-cam.location).to_track_quat('-Z','Y').to_euler();bpy.context.view_layer.update()
 points=[]
 for a in anchors:
  v=world_to_camera_view(scene,cam,Vector(a));points.append([round(v.x,5),round(1-v.y,5)])
 name=f"clinic-view-{n+1}.png";scene.render.filepath="//"+name;views.append({"image":name,"anchors":points})
 if n==0:bpy.ops.wm.save_as_mainfile(filepath=str(output/"clinic.blend"))
 if os.environ.get("DL_EXPORT_ONLY")!="1": bpy.ops.render.render(write_still=True)
(output/"clinic-views.json").write_text(json.dumps(views,ensure_ascii=False,indent=2))
web_views=[{"image":"assets/"+v["image"],"anchors":v["anchors"]} for v in views]
(output/"clinic-views.js").write_text("window.DL_CLINIC_VIEWS="+json.dumps(web_views,separators=(",",":"))+";\n")
print("CLINIC_ASSETS_READY",len(assets),len(views))
