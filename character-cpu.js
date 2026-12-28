/* Local CPU fallback for the project's five original static GLBs.
   No WebGL, no remote service. Triangle rasterization with depth buffering. */
(() => {
"use strict";
const clamp=x=>Math.max(0,Math.min(1,x));
const normalize=a=>{let n=Math.hypot(...a)||1;return a.map(x=>x/n)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const key=normalize([-.5,.85,.65]),fill=normalize([.65,.30,-.4]);
function normalTransform(m,n){
 const a=[m[0],m[1],m[2]],b=[m[4],m[5],m[6]],c=[m[8],m[9],m[10]];
 const ca=cross(b,c),cb=cross(c,a),cc=cross(a,b),det=dot(a,ca),sign=det<0?-1:1;
 return normalize([sign*(ca[0]*n[0]+cb[0]*n[1]+cc[0]*n[2]), sign*(ca[1]*n[0]+cb[1]*n[1]+cc[1]*n[2]), sign*(ca[2]*n[0]+cb[2]*n[1]+cc[2]*n[2])]);
}
function component(a,i){let v=a.out[i];if(!a.normalized)return v;
 return a.type===5121?v/255:a.type===5123?v/65535:a.type===5120?Math.max(-1,v/127):a.type===5122?Math.max(-1,v/32767):v;
}
function prepare(model,math){
 const g=model.g,geometry=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let tris=0;
 function walk(id,parent){
  const node=g.nodes[id],matrix=math.mul(parent,math.local(node));
  if(node.mesh!==undefined)for(const p of g.meshes[node.mesh].primitives){
   if((p.mode??4)!==4||p.attributes.NORMAL===undefined)throw Error("Unsupported static primitive");
   const pos=math.accessor(model,p.attributes.POSITION),normal=math.accessor(model,p.attributes.NORMAL);
   const cols=p.attributes.COLOR_0===undefined?null:math.accessor(model,p.attributes.COLOR_0);
   const index=p.indices===undefined?null:math.accessor(model,p.indices);
   const mat=g.materials?.[p.material]?.pbrMetallicRoughness?.baseColorFactor||[1,1,1,1];
   const xyz=new Float32Array(pos.count*3),rgb=new Float32Array(pos.count*3);
   for(let i=0;i<pos.count;i++){
    const j=i*3, world=math.trans(matrix,[pos.out[j],pos.out[j+1],pos.out[j+2]]);
    const n=normalTransform(matrix,[component(normal,j),component(normal,j+1),component(normal,j+2)]);
    const light=.62+.40*Math.max(0,dot(n,key))+.14*Math.max(0,dot(n,fill));
    for(let k=0;k<3;k++){
     xyz[j+k]=world[k];lo[k]=Math.min(lo[k],world[k]);hi[k]=Math.max(hi[k],world[k]);
     const v=cols?component(cols,i*cols.n+k):1;
     rgb[j+k]=255*Math.pow(clamp(v*mat[k]*light),1/2.2);
    }
   }
   const inds=index?index.out:Uint32Array.from({length:pos.count},(_,i)=>i);
   if(inds.length%3!==0||Array.from(inds).some(i=>i>=pos.count))throw Error("Invalid triangles");
   tris+=inds.length/3;geometry.push({xyz,rgb,inds,count:pos.count});
  }
  for(const child of node.children||[])walk(child,matrix);
 }
 for(const id of g.scenes[g.scene||0].nodes)walk(id,math.I());
 const center=lo.map((x,i)=>(x+hi[i])/2),extent=hi.map((x,i)=>x-lo[i]),radius=Math.max(.02,Math.hypot(...extent)/2);
 if(!Number.isFinite(radius)||!geometry.length||tris>100000)throw Error("Unsupported CPU asset size");
 return {geometry,bounds:{center,extent,radius,tris}};
}
function render(ctx,data,vp,width,height){
 const image=ctx.createImageData(width,height),pixels=image.data,depth=new Float32Array(width*height);
 depth.fill(Infinity);
 for(let y=0;y<height;y++){
  const t=y/height,r=Math.round(246-18*t),g=Math.round(243-17*t),b=Math.round(235-20*t);
  for(let x=0;x<width;x++){const p=(y*width+x)*4;pixels[p]=r;pixels[p+1]=g;pixels[p+2]=b;pixels[p+3]=255;}
 }
 let drawn=0;
 for(const part of data.geometry){
  const {xyz,rgb,inds,count}=part,scr=new Float32Array(count*4);
  for(let i=0;i<count;i++){
   const j=i*3,s=i*4,x=xyz[j],y=xyz[j+1],z=xyz[j+2];
   const cx=vp[0]*x+vp[4]*y+vp[8]*z+vp[12],cy=vp[1]*x+vp[5]*y+vp[9]*z+vp[13],cz=vp[2]*x+vp[6]*y+vp[10]*z+vp[14],w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
   scr[s]=(cx/w*.5+.5)*width;scr[s+1]=(-cy/w*.5+.5)*height;scr[s+2]=cz/w;scr[s+3]=w;
  }
  for(let i=0;i<inds.length;i+=3){
   const a=inds[i],b=inds[i+1],c=inds[i+2],ia=a*4,ib=b*4,ic=c*4;
   if(scr[ia+3]<=.001||scr[ib+3]<=.001||scr[ic+3]<=.001)continue;
   const ax=scr[ia],ay=scr[ia+1],bx=scr[ib],by=scr[ib+1],cx=scr[ic],cy=scr[ic+1];
   const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
   if(!Number.isFinite(area)||Math.abs(area)<.001)continue;
   const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)));
   const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));
   const ra=a*3,rb=b*3,rc=c*3,az=scr[ia+2],bz=scr[ib+2],cz=scr[ic+2];
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    let px=x+.5,py=y+.5;
    const u=((bx-px)*(cy-py)-(by-py)*(cx-px))/area;
    const v=((cx-px)*(ay-py)-(cy-py)*(ax-px))/area;
    const w=1-u-v;if(u<-.00001||v<-.00001||w<-.00001)continue;
    const z=u*az+v*bz+w*cz,k=y*width+x;
    if(z<-1||z>1||z>=depth[k])continue;depth[k]=z;const out=k*4;
    pixels[out]=u*rgb[ra]+v*rgb[rb]+w*rgb[rc];
    pixels[out+1]=u*rgb[ra+1]+v*rgb[rb+1]+w*rgb[rc+1];
    pixels[out+2]=u*rgb[ra+2]+v*rgb[rb+2]+w*rgb[rc+2];
   }
   drawn++;
  }
 }
 let visible=0;for(const z of depth)if(z!==Infinity)visible++;
 ctx.putImageData(image,0,0);
 return {triangles:drawn,visiblePixels:visible};
}
const api={prepare,render};
if(typeof module!=="undefined")module.exports=api;else window.DLCharacterCPU=api;
})();
