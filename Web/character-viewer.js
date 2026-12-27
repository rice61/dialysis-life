/* Original, dependency-free static GLB viewer. No external assets, no clinical data or operations. */
(() => {
"use strict";
const cast=[
 {key:"ming",name:"阿明",desc:"58 歲｜深藍外套、米色長褲；喜歡老歌與園藝。",glb:"assets/characters/ming.glb",img:"assets/characters/ming.png"},
 {key:"meiling",name:"美玲",desc:"62 歲｜粉紅針織外套；喜歡編織與拍照。",glb:"assets/characters/meiling.glb",img:"assets/characters/meiling.png"},
 {key:"chen",name:"陳護理師",desc:"30 歲出頭｜淡紫制服、低髮髻。",glb:"assets/characters/chen.glb",img:"assets/characters/chen.png"},
 {key:"lin",name:"林醫師",desc:"40 歲後段｜白袍、淡藍襯衫與眼鏡。",glb:"assets/characters/lin.glb",img:"assets/characters/lin.png"},
 {key:"chang",name:"張護理師",desc:"20 歲後段｜鼠尾草綠制服。",glb:"assets/characters/chang.glb",img:"assets/characters/chang.png"}
];
const $=id=>document.getElementById(id), canvas=$("view"), softwareCanvas=$("softwareView"), fallback=$("fallback"), hint=$("hint"), zoom=$("zoom");
const I=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mul(a,b){const r=new Float32Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)r[c*4+i]+=a[k*4+i]*b[c*4+k];return r}
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n)};
function trans(m,p){return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]}
function local(n){if(n.matrix)return new Float32Array(n.matrix);const [x,y,z,w]=n.rotation||[0,0,0,1],[sx,sy,sz]=n.scale||[1,1,1],[tx,ty,tz]=n.translation||[0,0,0];
return new Float32Array([(1-2*y*y-2*z*z)*sx,(2*x*y+2*z*w)*sx,(2*x*z-2*y*w)*sx,0,(2*x*y-2*z*w)*sy,(1-2*x*x-2*z*z)*sy,(2*y*z+2*x*w)*sy,0,(2*x*z+2*y*w)*sz,(2*y*z-2*x*w)*sz,(1-2*x*x-2*y*y)*sz,0,tx,ty,tz,1])}
function view(eye,center){let z=norm(sub(eye,center)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function perspective(fov,aspect,near,far){let f=1/Math.tan(fov/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0])}
function parse(buf){let d=new DataView(buf);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==buf.byteLength)throw Error("GLB");let g=null,bin=null;for(let i=12;i+8<=buf.byteLength;){const len=d.getUint32(i,true),type=d.getUint32(i+4,true);i+=8;if(i+len>buf.byteLength)throw Error("GLB length");if(type===0x4e4f534a)g=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,i,len)));if(type===0x004e4942)bin=buf.slice(i,i+len);i+=len}if(!g||!bin||g.buffers.some(x=>x.uri)||g.extensionsRequired?.length||g.skins?.length)throw Error("Only static embedded GLB");return {g,bin}}
const types={5120:[Int8Array,1,"getInt8"],5121:[Uint8Array,1,"getUint8"],5122:[Int16Array,2,"getInt16"],5123:[Uint16Array,2,"getUint16"],5125:[Uint32Array,4,"getUint32"],5126:[Float32Array,4,"getFloat32"]}, dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function accessor(model,index){let a=model.g.accessors[index],b=model.g.bufferViews[a.bufferView],t=types[a.componentType],n=dims[a.type];if(!b||b.buffer!==0||!t||!n||a.sparse)throw Error("Unsupported accessor");let out=new t[0](a.count*n),dv=new DataView(model.bin),off=(b.byteOffset||0)+(a.byteOffset||0),stride=b.byteStride||n*t[1];for(let k=0;k<a.count;k++)for(let j=0;j<n;j++)out[k*n+j]=dv[t[2]](off+k*stride+j*t[1],true);return {out,n,type:a.componentType,count:a.count,normalized:!!a.normalized}}
let gl,program,model=null,drawables=[],gpu=[],bounds=null,active=0,generation=0,yaw=0.22,pitch=0.08,rotationDrag=null,mode="none",gpuDisabled=false,gpuReason="",cpuData=null,cpuCtx=null,queued=false;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
function setup(){gl=canvas.getContext("webgl2",{alpha:false,antialias:true});if(!gl)throw Error("WebGL2 not available");
const vs=shader(gl.VERTEX_SHADER,`#version 300 es
in vec3 pos; in vec3 normal; in vec4 vertexColor; uniform mat4 uModel,uVP; out vec3 n; out vec4 vc; void main(){gl_Position=uVP*uModel*vec4(pos,1.0);n=normalize(mat3(transpose(inverse(uModel)))*normal);vc=vertexColor;}`);
const fs=shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float; in vec3 n; in vec4 vc; uniform vec4 color; out vec4 outColor; void main(){vec3 nn=normalize(n);float key=max(0.0,dot(nn,normalize(vec3(-.5,.85,.65))));float fill=max(0.0,dot(nn,normalize(vec3(.65,.30,-.4))));vec3 c=color.rgb*vc.rgb*(.57+.48*key+.13*fill);outColor=vec4(pow(max(c,vec3(0.0)),vec3(1.0/2.2)),1.0);}`);
program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);gl.enable(gl.DEPTH_TEST);gl.clearColor(.91,.90,.86,1);gl.useProgram(program);}
function clear(){if(gl){for(let x of gpu)gl.deleteBuffer(x); for(let d of drawables)gl.deleteVertexArray(d.vao)}gpu=[];drawables=[];bounds=null;model=null;cpuData=null;mode="none";}
function upload(target,data){const b=gl.createBuffer();gpu.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;}
function makeDrawables(m){const g=m.g,lowest=[Infinity,Infinity,Infinity],highest=[-Infinity,-Infinity,-Infinity];let tris=0;
function walk(id,parent){const node=g.nodes[id],matrix=mul(parent,local(node));if(node.mesh!==undefined){for(const p of g.meshes[node.mesh].primitives){if((p.mode??4)!==4||p.attributes.NORMAL===undefined)throw Error("Unsupported mesh primitive");const pos=accessor(m,p.attributes.POSITION),normal=accessor(m,p.attributes.NORMAL),vao=gl.createVertexArray();gl.bindVertexArray(vao);
upload(gl.ARRAY_BUFFER,pos.out);let loc=gl.getAttribLocation(program,"pos");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,pos.type,pos.normalized,0,0);
upload(gl.ARRAY_BUFFER,normal.out);loc=gl.getAttribLocation(program,"normal");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,normal.type,normal.normalized,0,0);
let colLoc=gl.getAttribLocation(program,"vertexColor");if(p.attributes.COLOR_0!==undefined){let colorAccessor=accessor(m,p.attributes.COLOR_0);upload(gl.ARRAY_BUFFER,colorAccessor.out);gl.enableVertexAttribArray(colLoc);gl.vertexAttribPointer(colLoc,colorAccessor.n,colorAccessor.type,colorAccessor.normalized,0,0)}else{gl.disableVertexAttribArray(colLoc);gl.vertexAttrib4f(colLoc,1,1,1,1)}
let indices=p.indices===undefined?null:accessor(m,p.indices);if(indices)upload(gl.ELEMENT_ARRAY_BUFFER,indices.out);let count=indices?indices.count:pos.count;tris+=Math.floor(count/3);
let material=g.materials?.[p.material]?.pbrMetallicRoughness?.baseColorFactor||[1,1,1,1];drawables.push({vao,matrix,count,index:indices?.type,color:material});
for(let i=0;i<pos.out.length;i+=3){let v=trans(matrix,[pos.out[i],pos.out[i+1],pos.out[i+2]]);for(let j=0;j<3;j++){lowest[j]=Math.min(lowest[j],v[j]);highest[j]=Math.max(highest[j],v[j])}}}}
for(const c of node.children||[])walk(c,matrix)}
for(const n of g.scenes[g.scene||0].nodes)walk(n,I());gl.bindVertexArray(null);
let center=lowest.map((x,i)=>(x+highest[i])/2), extent=highest.map((x,i)=>x-lowest[i]), radius=Math.max(.02,Math.hypot(...extent)/2);if(!Number.isFinite(radius)||!drawables.length)throw Error("Empty model");bounds={center,extent,radius,tris};
}
const math={I,mul,local,trans,accessor};
function cameraMatrix(aspect){let dist=(Math.max(bounds.extent[1]/2,Math.hypot(bounds.extent[0],bounds.extent[2])/(2*aspect))/Math.tan(Math.PI/8)*1.36+bounds.extent[2]*.35)/Number(zoom.value),center=bounds.center,eye=[center[0]+Math.sin(yaw)*Math.cos(pitch)*dist,center[1]+Math.sin(pitch)*dist,center[2]+Math.cos(yaw)*Math.cos(pitch)*dist];return mul(perspective(Math.PI/4,aspect,dist*.01,dist+bounds.radius*6),view(eye,center));}
function draw(){
 if(!bounds||mode==="none")return;
 if(mode==="cpu"){
  const r=softwareCanvas.getBoundingClientRect();if(!r.width||!r.height)return;
  const scale=Math.min(window.devicePixelRatio||1,1.5,860/Math.max(r.width,r.height));
  const w=Math.max(1,Math.round(r.width*scale)),h=Math.max(1,Math.round(r.height*scale));
  if(softwareCanvas.width!==w)softwareCanvas.width=w;if(softwareCanvas.height!==h)softwareCanvas.height=h;
  const stats=window.DLCharacterCPU.render(cpuCtx,cpuData,cameraMatrix(w/h),w,h);
  softwareCanvas.dataset.visiblePixels=String(stats.visiblePixels);
  canvas.dataset.visiblePixels=String(stats.visiblePixels);
  return;
 }
 if(!gl||!drawables.length||canvas.hidden)return;
 let r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
 let scale=Math.min(window.devicePixelRatio||1,2);
 let w=Math.max(1,Math.round(r.width*scale)),h=Math.max(1,Math.round(r.height*scale));
 if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.useProgram(program);gl.uniformMatrix4fv(gl.getUniformLocation(program,"uVP"),false,cameraMatrix(w/h));
 for(const d of drawables){gl.bindVertexArray(d.vao);gl.uniformMatrix4fv(gl.getUniformLocation(program,"uModel"),false,d.matrix);gl.uniform4fv(gl.getUniformLocation(program,"color"),d.color);if(d.index)gl.drawElements(gl.TRIANGLES,d.count,d.index,0);else gl.drawArrays(gl.TRIANGLES,0,d.count)}gl.bindVertexArray(null);
}
function requestDraw(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;try{draw()}catch(e){canvas.dataset.error=String(e.message||e);showFallback(cast[active],"互動模式暫停");}})}
function controls(enabled){for(const id of ["zoom","left","right","reset"])$(id).disabled=!enabled}
function showFallback(c,msg){clear();controls(false);canvas.hidden=true;softwareCanvas.hidden=true;fallback.hidden=false;fallback.src=c.img;hint.textContent=msg+" · Blender 渲染圖";canvas.dataset.status="fallback";canvas.dataset.mode="image";delete canvas.dataset.visiblePixels;}
function prepareCPU(parsed){cpuCtx=cpuCtx||softwareCanvas.getContext("2d",{alpha:false});if(!cpuCtx||!window.DLCharacterCPU)throw Error("CPU Canvas mode unavailable");cpuData=window.DLCharacterCPU.prepare(parsed,math);bounds=cpuData.bounds;mode="cpu";}
async function choose(i){
 let token=++generation,c=cast[i];active=i;$("name").textContent=c.name;$("desc").textContent=c.desc;
 document.querySelectorAll("#cast button").forEach((b,j)=>b.setAttribute("aria-pressed",j===i));
 zoom.value=1;yaw=.22;pitch=.08;hint.textContent="載入 "+c.name+"…";canvas.dataset.status="loading";controls(false);
 try{
  const res=await fetch(c.glb);if(!res.ok)throw Error("Model unavailable");let parsed=parse(await res.arrayBuffer());if(token!==generation)return;
  clear();model=parsed;
  if(!gpuDisabled){
   try{if(!gl)setup();makeDrawables(parsed);mode="gpu";}
   catch(e){gpuReason=String(e.message||e);clear();gpuDisabled=true;gl=null;}
  }
  if(mode!=="gpu")prepareCPU(parsed);
  canvas.hidden=mode!=="gpu";softwareCanvas.hidden=mode!=="cpu";fallback.hidden=true;draw();
  if(mode==="cpu"&&Number(softwareCanvas.dataset.visiblePixels)<10)throw Error("CPU model pixels unavailable");
  canvas.dataset.status="ready";canvas.dataset.mode=mode;canvas.dataset.triangles=String(bounds.tris);
  if(gpuReason)canvas.dataset.gpuReason=gpuReason;delete canvas.dataset.error;
  controls(true);hint.textContent=mode==="gpu"?"拖曳旋轉 · WebGL 2 靜態模型":"拖曳旋轉 · CPU 相容模式（無 WebGL 2）";
 }catch(e){if(token===generation){canvas.dataset.error=String(e.message||e);showFallback(c,"此裝置未能啟動互動3D");}}
}
cast.forEach((c,i)=>{let b=document.createElement("button");b.textContent=c.name;b.setAttribute("aria-pressed","false");b.onclick=()=>choose(i);$("cast").append(b)});
function reset(){yaw=.22;pitch=.08;zoom.value=1;requestDraw()}
$("left").onclick=()=>{yaw-=.35;requestDraw()};$("right").onclick=()=>{yaw+=.35;requestDraw()};$("reset").onclick=reset;zoom.oninput=requestDraw;window.addEventListener("resize",requestDraw);
for(const surface of [canvas,softwareCanvas]){surface.addEventListener("pointerdown",e=>{rotationDrag=[e.clientX,e.clientY];surface.setPointerCapture(e.pointerId)});surface.addEventListener("pointermove",e=>{if(!rotationDrag)return;yaw+=(e.clientX-rotationDrag[0])*.012;pitch=Math.max(-1.1,Math.min(1.1,pitch+(e.clientY-rotationDrag[1])*.009));rotationDrag=[e.clientX,e.clientY];requestDraw()});function end(){rotationDrag=null}surface.addEventListener("pointerup",end);surface.addEventListener("pointercancel",end);}
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();gpuDisabled=true;gpuReason="WebGL context lost";gl=null;choose(active);});choose(0);
})();
