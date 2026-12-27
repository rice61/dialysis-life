// Offline benchmark of the original clinic GLB using the existing CPU viewer.
// The file chooser, Canvas upload, browser compositor and GPU are outside this harness.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {performance} = require("node:perf_hooks");

const web = path.resolve(__dirname, "../../Web");
const viewer = fs.readFileSync(path.join(web, "character-viewer.js"), "utf8");
const cpu = require(path.join(web, "character-cpu.js"));
const file = fs.readFileSync(path.join(web, "assets/clinic.glb"));
const glb = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);

function assetStats({g}) {
  const visible = [];
  function visit(index) {
    const node = g.nodes[index];
    if (node.mesh !== undefined) visible.push(...g.meshes[node.mesh].primitives);
    (node.children ?? []).forEach(visit);
  }
  g.scenes[g.scene ?? 0].nodes.forEach(visit);

  const materials = new Map();
  const accessorBytes = (index) => {
    const accessor = g.accessors[index];
    const components = {SCALAR:1, VEC2:2, VEC3:3, VEC4:4};
    const componentBytes = {5120:1, 5121:1, 5122:2, 5123:2, 5125:4, 5126:4};
    return accessor.count * components[accessor.type] * componentBytes[accessor.componentType];
  };
  let triangles = 0;
  let uploadBytes = 0;
  for (const primitive of visible) {
    assert.equal(primitive.mode ?? 4, 4);
    const vertex = primitive.attributes.POSITION;
    const indices = primitive.indices ?? vertex;
    assert.equal(g.accessors[indices].count % 3, 0);
    triangles += g.accessors[indices].count / 3;
    const used = [vertex, primitive.attributes.NORMAL, primitive.attributes.COLOR_0, primitive.indices];
    for (const index of used) if (index !== undefined) uploadBytes += accessorBytes(index);
    const material = primitive.material ?? "default";
    materials.set(material, (materials.get(material) ?? 0) + 1);
  }
  assert.ok(Number.isFinite(uploadBytes));
  return {
    glbBytes: file.length,
    nodes: g.nodes.length,
    triangles,
    primitiveInstances: visible.length,
    usedMaterials: materials.size,
    textureCount: g.textures?.length ?? 0,
    uploadBytesWithoutTextureOrDriverOverhead: uploadBytes,
    mostRepeatedMaterialPrimitiveCount: Math.max(...materials.values())
  };
}

function summary(samples) {
  assert.ok(samples.length);
  const sorted = samples.slice().sort((a,b) => a-b);
  const at = (q) => +sorted[Math.ceil(q * sorted.length) - 1].toFixed(2);
  return {samples:samples.length, p50:at(.5), p95:at(.95)};
}

async function run(width, height) {
  const dims = {width,height};
  const elements = new Map();
  const frameJobs = [];
  let model;
  let frame;
  const canvas = {
    createImageData(w,h) { return {data:new Uint8ClampedArray(w*h*4)}; },
    putImageData() {}
  };
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      dataset:{},
      addEventListener() {},
      setAttribute() {},
      append() {},
      getBoundingClientRect: () => dims,
      getContext: () => id === "softwareView" ? canvas : null
    });
    return elements.get(id);
  }
  const prepareMs = [];
  const frames = [];
  const context = {
    TextDecoder,
    document:{
      getElementById:element,
      createElement:()=>element("castButton"),
      querySelectorAll:()=>[]
    },
    window:{
      devicePixelRatio:1,
      addEventListener() {},
      DLCharacterCPU:{
        prepare(parsed, math) {
          model = parsed;
          const time = performance.now();
          const prepared = cpu.prepare(parsed, math);
          prepareMs.push(performance.now() - time);
          return prepared;
        },
        render(...args) {
          const time = performance.now();
          frame = cpu.render(...args);
          frames.push(performance.now() - time);
          return frame;
        }
      }
    },
    // Feed the existing loader the clinic instead of its first character.
    fetch:async () => ({ok:true, arrayBuffer:async () => glb}),
    requestAnimationFrame: job => frameJobs.push(job)
  };

  const started = performance.now();
  vm.runInNewContext(viewer, context, {filename:"character-viewer.js"});
  await new Promise(resolve => setImmediate(resolve));
  const loadAndFirstFrameMs = performance.now() - started;
  const view = element("view");
  assert.equal(view.dataset.status,"ready",view.dataset.error);
  assert.equal(view.dataset.mode,"cpu");
  assert.equal(+view.dataset.triangles, assetStats(model).triangles);
  assert.ok(frame.visiblePixels > 100);
  const firstPixels = frame.visiblePixels;
  const pixelCounts = new Set([firstPixels]);
  for (let i=0; i<23; i++) {
    element("right").onclick();
    assert.equal(frameJobs.length,1);
    frameJobs.shift()();
    assert.equal(view.dataset.status,"ready",view.dataset.error);
    assert.ok(frame.visiblePixels > 100);
    pixelCounts.add(frame.visiblePixels);
  }
  assert.ok(pixelCounts.size > 1, "rotation must change projected coverage");
  assert.equal(frames.length,24);
  return {
    asset:assetStats(model),
    loadAndFirstFrameMs:+loadAndFirstFrameMs.toFixed(2),
    prepareMs:+prepareMs[0].toFixed(2),
    firstPixels,
    distinctPixelCounts:pixelCounts.size,
    renderMs:summary(frames.slice(4)),
    resolution:[width,height]
  };
}

(async () => {
  const lower = await run(360,260);
  const upper = await run(720,520);
  assert.deepEqual(lower.asset,upper.asset);
  console.log(JSON.stringify({
    runtime:process.version,
    platform:process.platform,
    architecture:process.arch,
    asset:lower.asset,
    cpuRuns:[lower,upper].map(({asset, ...run})=>run)
  },null,2));
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
