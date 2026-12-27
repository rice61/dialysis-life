const test = require('node:test');
const assert = require('node:assert/strict');
const CPU=require('../../Web/character-cpu.js');
const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function fakeCanvas() {
 let saved;
 return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:(image)=>{saved=image.data},pixels:()=>saved};
}
function triangle(z,color) {
 return {xyz:new Float32Array([-.8,-.8,z,.8,-.8,z,0,.8,z]),rgb:new Float32Array([...color,...color,...color]),inds:new Uint32Array([0,1,2]),count:3};
}
test('CPU renderer depth buffer hides farther triangles regardless of ordering',()=>{
 const a=triangle(-.5,[255,0,0]), b=triangle(.5,[0,0,255]);
 for(const geometry of [[a,b],[b,a]]) {
   const ctx=fakeCanvas(),stats=CPU.render(ctx,{geometry},identity,32,32);
   assert.equal(stats.triangles,2); assert.ok(stats.visiblePixels>100);
   assert.deepEqual(Array.from(ctx.pixels().slice((16*32+16)*4,(16*32+16)*4+4)),[255,0,0,255]);
 }
});
test('CPU renderer changes projected mesh pixels after transformation',()=>{
 const geometry=[triangle(0,[0,255,0])],ctx=fakeCanvas();
 const count1=CPU.render(ctx,{geometry},identity,64,64).visiblePixels;
 const scaled=identity.slice();scaled[0]=.5;
 const count2=CPU.render(ctx,{geometry},scaled,64,64).visiblePixels;
 assert.ok(count2<count1 && count2>0);
});
