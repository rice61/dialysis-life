"""Five original fictional adults for the Dialysis Life MVP, Blender 4.x.
Art only; human-made geometry/colors, no image textures, patient data, clinical props,
medical instructions or network. Neutral static poses and rigid-segment joint pivots
(not a deforming armature). -- OUTPUT_DIR; DL_EXPORT_ONLY=1 skips all PNG rendering.
"""
import bpy, math, os, sys
from pathlib import Path
from mathutils import Vector

root=Path(__file__).resolve().parents[2]
args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
out=Path(args[0]).resolve() if args else root/"Web"/"assets"/"characters"
out.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.object.select_all(action="SELECT");bpy.ops.object.delete(use_global=False)
for c in list(bpy.data.collections):
 if not c.objects:bpy.data.collections.remove(c)

def rgba(h):
 h=h.lstrip("#")
 def lin(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
 return tuple(lin(int(h[i:i+2],16)/255) for i in (0,2,4))+(1.0,)
def mix(a,b,t):
 a,b=rgba(a),rgba(b)
 return tuple(a[i]*(1-t)+b[i]*t for i in range(4))
def col(h):return rgba(h) if isinstance(h,str) else h
palette=bpy.data.materials.new("Original shared vertex-color matte")
palette.use_nodes=True;bs=palette.node_tree.nodes.get("Principled BSDF")
attr=palette.node_tree.nodes.new("ShaderNodeVertexColor");attr.layer_name="Color"
palette.node_tree.links.new(attr.outputs["Color"],bs.inputs["Base Color"])
bs.inputs["Roughness"].default_value=.80
palette.diffuse_color=(.65,.60,.52,1)
background=bpy.data.materials.new("Warm studio floor");background.diffuse_color=rgba("DED7CD");background.use_nodes=True
background.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value=rgba("DED7CD")
background.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value=.9

class Part:
 def __init__(self):self.verts=[];self.faces=[];self.colors=[];self.smooth=[]
 def add(self,vs,fs,colors,smooth=True):
  off=len(self.verts);self.verts.extend(vs)
  self.faces.extend(tuple(off+i for i in f) for f in fs)
  self.colors.extend([col(colors)]*len(fs) if isinstance(colors,str) or (len(colors)==4 and isinstance(colors[0],(float,int))) else [col(c) for c in colors])
  self.smooth.extend([smooth]*len(fs) if isinstance(smooth,bool) else smooth)
 def loft(self,rings,color,n=16):
  # rings: (z,cx,cy,rx,ry), ordered from bottom to top
  vs=[(cx+rx*math.cos(2*math.pi*i/n),cy+ry*math.sin(2*math.pi*i/n),z) for z,cx,cy,rx,ry in rings for i in range(n)]
  fs=[tuple(reversed(range(n))),tuple(range((len(rings)-1)*n,len(rings)*n))]
  for j in range(len(rings)-1):
   for i in range(n):fs.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
  self.add(vs,fs,color,[False,False]+[True]*(len(fs)-2))
 def ell(self,center,radii,color,segments=12,latitudes=6):
  cx,cy,cz=center;rx,ry,rz=radii
  vs=[(cx,cy,cz-rz)]
  for j in range(1,latitudes):
   a=-math.pi/2+math.pi*j/latitudes
   for i in range(segments):
    b=2*math.pi*i/segments;vs.append((cx+rx*math.cos(a)*math.cos(b),cy+ry*math.cos(a)*math.sin(b),cz+rz*math.sin(a)))
  vs.append((cx,cy,cz+rz));end=len(vs)-1
  fs=[(0,1+(i+1)%segments,1+i) for i in range(segments)]
  for j in range(latitudes-2):
   o=1+j*segments
   for i in range(segments):fs.append((o+i,o+(i+1)%segments,o+segments+(i+1)%segments,o+segments+i))
  o=1+(latitudes-2)*segments
  fs.extend((o+i,o+(i+1)%segments,end) for i in range(segments))
  self.add(vs,fs,color,True)
 def limb(self,a,b,profile,color,n=12):
  a,b=Vector(a),Vector(b);d=(b-a).normalized()
  u=d.cross(Vector((0,1,0))).normalized();v=d.cross(u).normalized()
  vs=[]
  for t,rx,ry in profile:
   ctr=a+(b-a)*t
   for i in range(n):
    ang=2*math.pi*i/n;vs.append(tuple(ctr+u*math.cos(ang)*rx+v*math.sin(ang)*ry))
  fs=[tuple(reversed(range(n))),tuple(range((len(profile)-1)*n,len(profile)*n))]
  for j in range(len(profile)-1):
   for i in range(n):fs.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
  self.add(vs,fs,color,[False,False]+[True]*(len(fs)-2))
 def line(self,points,r,color,n=5,closed=False):
  # continuous lightweight tube along artist-defined curves
  points=[Vector(p) for p in points];k=len(points);vs=[]
  for j,p in enumerate(points):
   t=(points[(j+1)%k]-points[(j-1)%k]) if closed else points[min(j+1,k-1)]-points[max(0,j-1)]
   t=t.normalized();u=t.cross(Vector((0,1,0)))
   if u.length<.001:u=t.cross(Vector((0,0,1)))
   u.normalize();v=t.cross(u).normalized()
   for i in range(n):
    a=2*math.pi*i/n;vs.append(tuple(p+u*(math.cos(a)*r)+v*(math.sin(a)*r)))
  fs=[]
  for j in range(k if closed else k-1):
   k2=(j+1)%k
   for i in range(n):fs.append((j*n+i,j*n+(i+1)%n,k2*n+(i+1)%n,k2*n+i))
  if not closed:fs.extend([tuple(reversed(range(n))),tuple(range((k-1)*n,k*n))])
  self.add(vs,fs,color,True)
 def box(self,center,dim,color):
  cx,cy,cz=center;x,y,z=(s*.5 for s in dim)
  vs=[(cx+a*x,cy+b*y,cz+c*z) for c in [-1,1] for b in [-1,1] for a in [-1,1]]
  self.add(vs,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],color,False)

# Character-specific palette and normal adult body measurements. Heights are fiction,
# and differences are ordinary appearance, not health indicators.
cast=[
 dict(id="ming",name="阿明",height=1.73,sx=1.02,sy=1.06,skin="DBAE8B",hair="514E46",hairhi="86827A",outer="41616F",shirt="9CAEB0",pants="B4A78C",shoe="59514F",kind="jacket",old=True,glasses=False,sex="m"),
 dict(id="meiling",name="美玲",height=1.58,sx=.91,sy=1.025,skin="E2B795",hair="4F3E37",hairhi="765A48",outer="BD8582",shirt="ECE2CD",pants="4B4442",shoe="65504A",kind="cardigan",old=True,glasses=True,sex="f"),
 dict(id="chen",name="陳護理師",height=1.63,sx=.91,sy=.94,skin="E3BDA2",hair="47352C",hairhi="74543E",outer="A7ACCF",shirt="C3C8E2",pants="A7ACCF",shoe="F1F1EF",kind="scrub",old=False,glasses=False,sex="f"),
 dict(id="lin",name="林醫師",height=1.76,sx=.99,sy=1.0,skin="DAB292",hair="48423D",hairhi="827B72",outer="F3F5F4",shirt="AFC7D6",pants="34465D",shoe="635042",kind="coat",old=True,glasses=True,sex="m"),
 dict(id="chang",name="張護理師",height=1.78,sx=1.015,sy=.97,skin="DDB18C",hair="49382E",hairhi="6B4C39",outer="81AFA8",shirt="9AC1BA",pants="81AFA8",shoe="647A78",kind="scrub",old=False,glasses=False,sex="m"),
]

def head(p,m):
 skin=m["skin"]; hair=m["hair"]; hi=m["hairhi"]
 chin=.0 if m["sex"]=="m" else .004
 p.loft([(1.442,0,-.006,.038,.040),(1.463,0,-.005,.054-chin,.059),(1.494,0,0,.077-chin,.072),(1.531,0,.002,.093-chin,.080),(1.579,0,.003,.100-chin,.086),(1.620,0,.006,.098-chin,.083),(1.658,0,.009,.086,.073),(1.688,0,.012,.061,.054),(1.708,0,.014,.026,.027)],skin,16)
 # ears and individually shaped face. Small facial geometry reads at closer camera while
 # keeping eyes and lips natural in size; no illness markers.
 for s in [-1,1]:
  p.ell((s*.100,.002,1.564),(.015,.019,.026),skin,8,4)
  p.ell((s*.107,-.001,1.564),(.006,.012,.015),mix(skin,"B27664",.36),6,3)
  x=s*.039
  p.ell((x,-.0785,1.580),(.020,.0092,.0094),"F4E8D8",10,5)
  p.ell((x,-.0873,1.580),(.0075,.0029,.0077),"5C4032",8,4)
  p.ell((x,-.0898,1.580),(.0037,.0015,.0041),"302C2B",6,3)
  p.ell((x-.0017,-.091,1.583),(.0015,.0008,.0015),"F6EBDC",6,3)
  p.line([(x-.018,-.077,1.581),(x-.009,-.085,1.588),(x+.007,-.085,1.589),(x+.018,-.077,1.581)],.00165,mix(hair,skin,.15),5)
  p.line([(x-.020,-.078,1.607),(x-.010,-.083,1.611),(x+.009,-.083,1.612),(x+.020,-.076,1.606)],.0030,mix(hair,"705344",.19),5)
  if m["old"]:
   crease=mix(skin,"926D60",.48 if m["id"]!="lin" else .32)
   p.line([(x-.012,-.078,1.568),(x+.003,-.082,1.567),(x+.013,-.078,1.569)],.0012,crease,4)
   p.line([(s*.027,-.076,1.535),(s*.034,-.074,1.523),(s*.036,-.070,1.513)],.0010,crease,4)
 # Bridge, nose tip, subtle lower lip and curved small smile.
 p.ell((0,-.081,1.568),(.012,.014,.027),skin,10,5)
 p.ell((0,-.102,1.551),(.015,.015,.011),skin,10,5)
 for s in [-1,1]:p.ell((s*.009,-.110,1.545),(.0030,.002,.0026),mix(skin,"916A54",.47),6,3)
 p.ell((0,-.0775,1.513),(.017,.004,.0055),mix(skin,"AE6D68",.55),10,4)
 p.line([(-.024,-.072,1.516),(-.012,-.080,1.514),(0,-.083,1.5135),(.012,-.080,1.514),(.024,-.072,1.517)],.0018,"8D6257",5)

 # Sculpted continuous cap, asymmetrical hairline and rounded swept top.
 # Hair is a free-standing original mesh rather than reference-image texture.
 vv=[];ff=[];N=20;R=6
 curl=m["id"]=="meiling";bun=m["id"]=="chen"
 rx=.110 if curl else .103;ry=.100 if curl else .091;rz=.126 if curl else .115;cz=1.607
 for j in range(R+1):
  u=j/R
  for i in range(N):
   th=2*math.pi*i/N
   front=max(0,-math.sin(th))
   back=max(0,math.sin(th))
   end=1.51-.42*front+.62*back
   if curl:end+=.27*(1-front)
   if bun:end+=.16*(1-front)
   end+=.05*math.sin(3*th)*front
   ph=.025+(end-.025)*u
   ripple=1+( .033 if curl else .011)*math.sin(th*(7 if curl else 4)+ph*2)*u
   vv.append((rx*math.sin(ph)*math.cos(th)*ripple,.016+ry*math.sin(ph)*math.sin(th)*ripple,cz+rz*math.cos(ph)+.004*math.cos(th)*math.sin(ph)))
 for j in range(R):
  for i in range(N):ff.append((j*N+i,(j+1)*N+i,(j+1)*N+(i+1)%N,j*N+(i+1)%N))
 ff.append(tuple(reversed(range(N))))
 p.add(vv,ff,hair,True)
 # Varied hair silhouettes and nuanced sweep accents.
 if curl:
  for th in [-2.70,-2.15,-.95,-.40,.15,2.9]:
   p.ell((.102*math.cos(th),.016+.092*math.sin(th),1.60+.012*math.sin(2*th)),(.026,.025,.035),mix(hair,hi,.23),8,4)
 elif bun:
  p.ell((0,.093,1.545),(.054,.044,.050),hair,12,6)
  p.line([(-.041,.108,1.555),(-.024,.127,1.579),(.004,.135,1.586),(.029,.123,1.568)],.0035,mix(hair,hi,.35),6)
 else:
  # small combed ribbons, with grey temple contrast for mature characters
  for j in range(3):
   p.line([(-.072+j*.017,-.034,1.681),(-.041+j*.019,-.046,1.704),(.005+j*.016,-.035,1.718),(.042+j*.01,-.015,1.712)],.0024,mix(hair,hi,.43 if m["old"] else .25),5)
  if m["old"]:
   for s in [-1,1]:p.ell((s*.098,-.011,1.597),(.008,.027,.029),mix(hair,hi,.60),8,4)
 if m["glasses"]:
  frame="796554" if curl else "474E51"
  for s in [-1,1]:
   x=s*.039
   pts=[(x+.0245*math.cos(2*math.pi*j/12),-.092,1.580+.015*math.sin(2*math.pi*j/12)) for j in range(12)]
   p.line(pts,.0020,frame,4,True)
   p.line([(x+s*.024,-.091,1.584),(s*.084,-.050,1.587),(s*.102,-.003,1.579)],.0019,frame,5)
  p.line([(-.0145,-.093,1.584),(0,-.098,1.589),(.0145,-.093,1.584)],.0020,frame,5)

def waist_rings(m):
 f=m["sex"]=="f"; coat=m["kind"]=="coat"
 hem=.925
 lower=[(.585,0,.003,.201,.135),(.74,0,.004,.212,.143),(.855,0,.005,.211,.153)] if coat else []
 return lower+[(hem,0,.005,.183 if coat else (.160 if f else .167),.118 if coat else .095),
  (.96,0,0,.163 if f else .162,.098),
  (1.035,0,0,.133 if f else .150,.088 if f else .103),
  (1.155,0,0,.155 if f else .175,.109 if f else .111),
  (1.255,0,0,.178 if f else .188,.108 if f else .107),
  (1.342,0,.007,.187 if f else .200,.087),
  (1.378,0,.005,.156 if f else .165,.076),
  (1.409,0,.003,.067,.057)]
def front_at(rings,x,z,offset=.002):
 for a,b in zip(rings,rings[1:]):
  if a[0] <= z <= b[0]:
   t=(z-a[0])/(b[0]-a[0]);cy=a[2]*(1-t)+b[2]*t;rx=a[3]*(1-t)+b[3]*t;ry=a[4]*(1-t)+b[4]*t;break
 else:
  a=rings[0] if z<rings[0][0] else rings[-1];cy,rx,ry=a[2:5]
 return cy-ry*math.sqrt(max(.01,1-(x/rx)**2))-offset
def front_panel(p,rings,rows,color,offset=.003,steps=6):
 vv=[];ff=[]
 for z,w in rows:
  for j in range(steps+1):
   x=(2*j/steps-1)*w
   vv.append((x,front_at(rings,x,z,offset),z))
 for j in range(len(rows)-1):
  for i in range(steps):
   a=j*(steps+1)+i;ff.append((a,a+1,a+steps+2,a+steps+1))
 p.add(vv,ff,color,True)
def torso(p,m):
 outer,shirt,skin=m["outer"],m["shirt"],m["skin"];kind=m["kind"];r=waist_rings(m)
 p.loft(r,outer,18)
 p.loft([(1.37,0,.003,.048,.047),(1.43,0,.004,.048,.044),(1.475,0,.001,.042,.037)],skin,12)
 if kind=="scrub":
  # Soft V neckline inset, trim, left breast pocket and abstract identity badge.
  front_panel(p,r,[(1.256,.003),(1.323,.040),(1.382,.056),(1.404,.045)],skin,.004,4)
  trim=mix(outer,"535B70" if m["id"]=="chen" else "435F59",.40)
  for s in [-1,1]:
   pts=[(s*x,front_at(r,s*x,z,.006),z) for x,z in [(0,1.255),(.041,1.324),(.057,1.385)]]
   p.line(pts,.004,trim,5)
  x=.104;z=1.20;y=front_at(r,x,z,.005)
  p.box((x,y,z),(.065,.006,.064),mix(outer,"F5F2EC",.14))
  p.line([(x-.028,y-.004,z+.025),(x+.028,y-.004,z+.025)],.0015,trim,4)
  # single fictitious badge; no identifying data or insignia.
  if m["id"]=="chang":
   for s in [-1,1]:
    p.line([(s*.045,front_at(r,s*.045,1.39,.007),1.39),(s*.018,front_at(r,s*.018,1.27,.007),1.27),(0,front_at(r,0,1.206,.009),1.206)],.0026,"536B69",5)
   x=0;z=1.182
  else:x=-.079;z=1.24
  y=front_at(r,x,z,.012)
  p.box((x,y,z),(.045,.006,.063),"EFEDE4")
  p.box((x,y-.004,z-.017),(.035,.002,.009),mix(outer,"626A70",.25))
 else:
  r0=r[0][0]
  rows=[(r0+.004,.055),(.96,.049),(1.035,.051),(1.155,.052),(1.255,.057),(1.342,.060),(1.405,.030)]
  if kind=="coat":
   front_panel(p,r,[(r0+.004,.058),(.74,.051),(.855,.046),(.957,.050)],m["pants"],.008)
   rows=[(.96,.049),(1.035,.051),(1.155,.052),(1.255,.057),(1.342,.060),(1.405,.030)]
  # remove duplicate/nonmonotonic hem rows for jackets.
  rows=[(z,w) for z,w in rows if z>=r0]
  front_panel(p,r,rows,shirt,.006)
  if kind=="jacket":
   for z in [1.005,1.060,1.115,1.170,1.225,1.280,1.335]:
    front_panel(p,r,[(z,.049),(z+.010,.049)],mix(shirt,"F6EFE1",.48),.008,6)
  # Opening seams/cardigan lapels
  for s in [-1,1]:
   zz=([r0+.012,.74,.855,.96] if kind=="coat" else [r0+.012])+[1.035,1.155,1.278,1.342,1.385]
   xx=([.060,.055,.050,.052] if kind=="coat" else [.057])+[.054,.055,.062,.079,.041]
   pts=[(s*x,front_at(r,s*x,z,.010),z) for x,z in zip(xx,zz)]
   p.line(pts,.0057 if kind=="coat" else .0042,mix(outer,"655E54",.15 if kind=="coat" else .19),5)
   if kind in ["coat","jacket"]:
    coords=[(s*.038,1.392),(s*.088,1.335),(s*.060,1.280),(s*.036,1.342)]
    p.add([(x,front_at(r,x,z,.013),z) for x,z in coords],[(0,1,2,3)],mix(outer,"F0EEE2",.24),True)
  if kind=="cardigan":
   for z in [1.028,1.105,1.185,1.265]:
    x=.063;p.ell((x,front_at(r,x,z,.012),z),(.006,.003,.006),mix(outer,"76584B",.40),8,4)
  elif kind=="coat":
   # pocket details, neutral badge and dark shirt buttons.
   for x in [-.104,.104]:
    z=1.095; y=front_at(r,x,z,.009)
    p.box((x,y,z),(.073,.005,.083),mix(outer,"B9C1C3",.27))
   x=.101;z=1.267;y=front_at(r,x,z,.012)
   p.box((x,y,z),(.048,.006,.057),"E1E4DE")
   p.box((x,y-.004,z-.017),(.036,.002,.009),"9EADB5")
   for z in [1.05,1.14,1.23,1.31]:
    p.ell((0,front_at(r,0,z,.010),z),(.0045,.003,.0045),"687E83",7,4)
 # Collar edges and neckline.
 if kind!="scrub":
  p.loft([(1.385,0,.002,.056,.046),(1.402,0,.002,.052,.043)],mix(shirt,outer,.24),12)

def build(m,xoff):
 c=bpy.data.collections.new(m["id"]+" | "+m["name"]);bpy.context.scene.collection.children.link(c)
 sz=m["height"]/1.75
 def tr(v):return Vector((v[0]*m["sx"]*sz,v[1]*m["sy"]*sz,v[2]*sz))
 groups={};poses={}
 def group(name,pivot,parent):
  g=Part();groups[name]=g;poses[name]=(pivot,parent);return g
 pelvis=group("pelvis",(0,0,.88),None)
 pelvis.loft([(.858,0,.002,.137,.074),(.875,0,.002,.153,.088),(.925,0,0,.159,.095),(.982,0,0,.144,.087)],m["pants"],16)
 trunk=group("torso",(0,0,.96),"pelvis");torso(trunk,m)
 face=group("head",(0,0,1.438),"torso");head(face,m)
 scrub=m["kind"]=="scrub"
 for side,s in [("L",-1),("R",1)]:
  shoulder=(s*.142,.003,1.326); elbow=(s*.244,-.003,1.105); wrist=(s*.271,-.018,.885)
  upper=group("upper_arm_"+side,shoulder,"torso")
  if scrub:
   # sleeve ends around upper-arm midpoint; exposed forearm and natural hand.
   mid=tuple(Vector(shoulder).lerp(Vector(elbow),.53))
   upper.limb(shoulder,mid,[(0,.057,.054),(.28,.071,.062),(.80,.056,.051),(1,.055,.047)],m["outer"],12)
   upper.limb(mid,elbow,[(0,.048,.042),(.42,.051,.045),(1.025,.044,.039)],m["skin"],10)
  else:
   upper.limb(shoulder,elbow,[(0,.060,.056),(.22,.072,.064),(.65,.060,.052),(1.03,.052,.047)],m["outer"],12)
  lower=group("forearm_"+side,elbow,"upper_arm_"+side)
  lower.limb(elbow,wrist,[(0,.051,.046),(.28,.048,.043),(.7,.038,.033),(1.035,.033,.028)],m["skin"] if scrub else m["outer"],12)
  if not scrub:
   lo=tuple(Vector(elbow).lerp(Vector(wrist),.82))
   lower.limb(lo,wrist,[(0,.037,.033),(1,.035,.030)],mix(m["outer"],"575A5A",.18),12)
  hand=group("hand_"+side,wrist,"forearm_"+side)
  hand.ell((s*.274,-.019,.855),(.033,.022,.048),m["skin"],10,5)
  for ix in range(4):
   x=s*(.252+.012*ix);z=.817+(.007 if ix in [0,3] else 0)
   hand.ell((x,-.025,z),(.0074,.012,.023),m["skin"],6,4)
  hand.ell((s*.247,-.036,.858),(.011,.012,.024),m["skin"],6,4)
  hip=(s*.086,.004,.890); knee=(s*.094,0,.500); ankle=(s*.108,0,.111)
  thigh=group("thigh_"+side,hip,"pelvis")
  thigh.limb(hip,knee,[(0,.085,.086),(.17,.083,.085),(.52,.073,.074),(1.028,.057,.061)],m["pants"],14)
  shin=group("shin_"+side,knee,"thigh_"+side)
  shin.limb(knee,ankle,[(0,.059,.062),(.30,.065,.065),(.62,.051,.050),(1.02,.042,.046)],m["pants"],12)
  foot=group("foot_"+side,ankle,"shin_"+side)
  x=ankle[0]
  foot.loft([(.0,x,-.041,.058,.112),(.020,x,-.041,.063,.118),(.030,x,-.041,.061,.115)],"E0DCD2" if scrub else "544B45",12)
  foot.loft([(.027,x,-.039,.059,.112),(.051,x,-.043,.059,.106),(.078,x,-.022,.053,.086),(.113,x,.001,.041,.047)],m["shoe"],12)
  if scrub:
   for j in range(3):foot.ell((x,-.050+j*.017,.069+j*.011),(.026,.004,.004),mix(m["shoe"],"F6F1E9",.45),8,4)

 # Mei-ling's everyday cloth tote: not clinical; attached to right hand group.
 if m["id"]=="meiling":
  g=groups["hand_R"]
  g.loft([(.59,.330,-.014,.070,.052),(.61,.330,-.014,.074,.052),(.735,.330,-.014,.081,.052),(.759,.330,-.014,.078,.047)],"B8A58F",12)
  g.line([(.266,-.048,.751),(.284,-.048,.829),(.330,-.041,.85),(.370,-.040,.823),(.393,-.039,.751)],.006,"897B69",6)
  g.line([(.267,.025,.751),(.282,.020,.826),(.330,.016,.845),(.369,.016,.826),(.392,.025,.751)],.006,"897B69",6)
 # Rigid-segment hierarchy, material palette shared across all colors.
 # Part mesh vertices use the local joint frame; rotate group empties to pose rigid segments.
 base=bpy.data.objects.new(m["id"]+"_floor_root",None);c.objects.link(base);base.location=(xoff,0,0)
 base.empty_display_size=.12;base["role"]="Fictional character; static rigid-joint prototype"
 base["height_m_target"]=m["height"];objects=[base];joints={}
 for key,g in groups.items():
  pivot,parent=poses[key];pivot=tr(pivot);parent_pivot=tr(poses[parent][0]) if parent else Vector((0,0,0))
  j=bpy.data.objects.new(m["id"]+"_"+key+"_pivot",None);c.objects.link(j);j.parent=joints[parent] if parent else base;j.location=pivot-parent_pivot;j.empty_display_size=.035;joints[key]=j;objects.append(j)
  mesh=bpy.data.meshes.new(m["id"]+"_"+key);mesh.from_pydata([tuple(tr(v)-pivot) for v in g.verts],[],g.faces);mesh.update()
  layer=mesh.color_attributes.new(name="Color",type="BYTE_COLOR",domain="CORNER")
  for poly,color,smooth in zip(mesh.polygons,g.colors,g.smooth):
   poly.use_smooth=smooth
   for idx in poly.loop_indices:layer.data[idx].color=color
  mesh.color_attributes.active_color=layer;mesh.materials.append(palette)
  ob=bpy.data.objects.new(m["id"]+"_"+key,mesh);c.objects.link(ob);ob.parent=j;objects.append(ob)
 return dict(collection=c,root=base,objects=objects,m=m,offset=xoff)

rows=[build(m,(i-2)*.72) for i,m in enumerate(cast)]
scene=bpy.context.scene
# geometry GLB only, one self-contained model at origin per person.
for row in rows:
 row["root"].location.x=0;bpy.context.view_layer.update()
 bpy.ops.object.select_all(action="DESELECT")
 for o in row["objects"]:o.select_set(True)
 bpy.context.view_layer.objects.active=row["root"]
 bpy.ops.export_scene.gltf(filepath=str(out/(row["m"]["id"]+".glb")),export_format="GLB",
  use_selection=True,export_apply=True,export_yup=True)
 row["root"].location.x=row["offset"]

# Studio scene. No external textures, post processing, or models.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.008));floor=bpy.context.object;floor.name="Preview floor";floor.data.materials.append(background)
scene.render.engine="CYCLES";scene.cycles.samples=20;scene.cycles.adaptive_threshold=.08;scene.cycles.use_denoising=False
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA"
scene.world.use_nodes=True;scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.68,.70,.73,1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value=.40
scene.view_settings.view_transform="AgX";scene.view_settings.look="AgX - Medium High Contrast";scene.view_settings.exposure=.15
def area(name,loc,power,size,target,color):
 bpy.ops.object.light_add(type="AREA",location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.shape="DISK";o.data.size=size;o.data.color=color;o.rotation_euler=(Vector(target)-o.location).to_track_quat("-Z","Y").to_euler()
area("Soft warm portrait key",(-3,-4,4.8),420,4.0,(0,0,.85),(1,.93,.83))
area("Face fill",(3,-2,3.4),230,4,(0,0,.9),(1,.97,.93))
area("Soft rim",(0,3,4.2),310,3.0,(0,0,1.0),(1,.95,.85))
bpy.ops.object.camera_add(location=(0,-7,2.2));cam=bpy.context.object;cam.name="Portrait camera";cam.data.type="ORTHO";scene.camera=cam
def aim(pos,target,scale):
 cam.location=pos;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat("-Z","Y").to_euler();cam.data.ortho_scale=scale
def lineup():
 for row in rows:row["collection"].hide_render=False;row["root"].location.x=row["offset"]
 floor.hide_render=False;scene.render.film_transparent=False;scene.render.resolution_x=1220;scene.render.resolution_y=660;scene.render.resolution_percentage=100
 aim((.4,-7,2.15),(0,0,.87),4.03);scene.render.filepath="//characters-lineup.png";bpy.context.view_layer.update()
lineup()
bpy.ops.wm.save_as_mainfile(filepath=str(out/"characters.blend"))
if os.environ.get("DL_EXPORT_ONLY")!="1":
 bpy.ops.render.render(write_still=True)
 floor.hide_render=True;scene.render.film_transparent=True
 scene.cycles.samples=16;scene.render.resolution_x=360;scene.render.resolution_y=460
 for row in rows:
  for other in rows:other["collection"].hide_render=(other is not row)
  row["root"].location.x=0
  h=row["m"]["height"]
  aim((.68,-5,1.6),(0,0,h*.52),h*1.16)
  scene.render.filepath="//"+row["m"]["id"]+".png";bpy.context.view_layer.update()
  bpy.ops.render.render(write_still=True)
  row["root"].location.x=row["offset"]
 lineup()
print("CHARACTER_ASSETS_READY",len(rows),out)
