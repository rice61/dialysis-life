// DOM contract smoke test for UI behavior without a browser. Does not certify CSS,
// touch input, image decode, visual layout, or real device behavior.
const test=require("node:test"), assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,"../../Web");
const Game=require(path.join(root,"game.js"));
class Element {
  constructor(tag,doc){this.doc=doc;this.tagName=tag;this._text="";this.children=[];this.attributes={};this.dataset={};this.hidden=false;this.disabled=false}
  set textContent(v){this.replaceChildren();this._text=v}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join("")}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){
    if(this.children.some(child=>find(child,x=>x===this.doc.activeElement)))this.doc.activeElement=this.doc.body;
    this._text="";this.children=nodes;
  }
  focus(){if(!this.disabled&&!this.hidden)this.doc.activeElement=this}
  setAttribute(key,value){this.attributes[key]=String(value)}
  addEventListener(){}
}
function ui(existingSave, {backup, setItemError, invalidPrimary = false, confirmImport = true} = {}){
  const doc={};
  const ids={};
  for (let id of ["day","credits","supplies","done","stations","controls","modeTitle","events","finish","next","message","room","rotate","reset","exportSave","importSave","saveFile","saveStatus","homeStage","sceneTitle","sceneSubtitle","team","teamGrid"])ids[id]=new Element(["finish","next","rotate","reset","exportSave","importSave"].includes(id)?"button":"div",doc);
  const gradient={addColorStop(){}};
  const canvasContext=new Proxy({createLinearGradient(){return gradient}},{get:(obj,key)=>obj[key]??(()=>{})});
  ids.room.getContext=()=>canvasContext;ids.room.width=920;ids.room.height=640;
  const modes=["center","patient"].map(id=>{const b=new Element("button",doc);b.dataset.mode=id;return b});
  const storage=new Map();if(existingSave)storage.set("dialysis-life-web-v1",JSON.stringify(existingSave));
  if (invalidPrimary) storage.set("dialysis-life-web-v1", "{broken");
  if (backup) storage.set("dialysis-life-web-v1-backup", JSON.stringify(backup));
  const fakeImage=class{constructor(){this.complete=false;this.naturalWidth=0}};
  const downloads = [];
  const blobs = new Map();
  const body = new Element("body",doc);
  doc.body=body;doc.activeElement=body;
  // Mirror the actual control order; hidden subtrees and disabled controls are skipped.
  body.append(...modes,ids.rotate,ids.stations,ids.controls,ids.events,ids.finish,ids.next,ids.exportSave,ids.importSave,ids.reset);
  const createElement = tag => {
    const element = new Element(tag,doc);
    if (tag === "a") {
      element.click = () => downloads.push({name:element.download, blob:blobs.get(element.href)});
      element.remove = () => { body.children = body.children.filter(child=>child!==element); };
    }
    return element;
  };
  const context=vm.createContext({DialysisGame:Game,Blob,URL:{
    createObjectURL:blob=>{blobs.set("blob:test",blob);return "blob:test"},
    revokeObjectURL:key=>blobs.delete(key)
  },setTimeout:fn=>fn(),document:Object.assign(doc,{getElementById:key=>ids[key],querySelectorAll:()=>modes,createElement}),localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>{if(setItemError===k)throw Error("QuotaExceededError");storage.set(k,v)},removeItem:k=>storage.delete(k)},window:{DL_CLINIC_VIEWS:[]},Image:fakeImage,confirm:()=>confirmImport});
  vm.runInContext(fs.readFileSync(path.join(root,"ui.js"),"utf8"),context);
  return {ids,modes,context,storage,downloads,doc};
}
function find(element,predicate){
  if(predicate(element))return element;
  for(let child of element.children){const found=find(child,predicate);if(found)return found}
}
function click(element,label){
  const b=find(element,x=>x.tagName==="button"&&x.textContent===label);
  assert.ok(b,"Missing button: "+label);assert.equal(b.disabled,false);b.onclick();
}
function select(element,label,value){
  const l=find(element,x=>x.tagName==="label"&&x._text===label);
  assert.ok(l);const s=l.children[0];s.value=value;s.onchange();
}
test("center UI role names, roster assignments and preserved old IDs",()=>{
  const {ids,storage}=ui();
  assert.match(ids.teamGrid.textContent,/陳護理師/);assert.match(ids.teamGrid.textContent,/張護理師/);assert.match(ids.teamGrid.textContent,/林醫師/);
  assert.equal(ids.homeStage.hidden,true);select(ids.controls,"患者","P05");assert.match(ids.controls.textContent,/阿明（虛構人物）/);
  select(ids.controls,"患者","P06");assert.match(ids.controls.textContent,/美玲（虛構人物）/);
  select(ids.controls,"患者","P05");select(ids.controls,"工作人員","N02");click(ids.controls,"安排機位 1");
  assert.match(ids.events.textContent,/阿明 · 機位 1/);assert.match(ids.events.textContent,/張護理師/);
  const restored=Game.restore(storage.get("dialysis-life-web-v1"));assert.equal(restored.state.events[0].patient,"P05");assert.equal(restored.state.events[0].staff,"N02");assert.equal(restored.error,false);
});
test("patient UI home scene and 7 distinct story prompts with valid actions",()=>{
  const {ids,modes,storage}=ui();modes[1].onclick();const prompts=[];
  for(let day=1;day<=7;day++){
    assert.equal(ids.homeStage.hidden,false);assert.equal(ids.room.hidden,true);assert.equal(ids.team.hidden,true);
    assert.equal(ids.sceneTitle.textContent,"小禾的家");
    prompts.push(find(ids.controls,x=>x.className==="story").children[0].textContent);
    click(ids.controls,"安靜地休息一下");assert.match(ids.controls.textContent,/獨處時間/);click(ids.controls,"前往照護中心");
    assert.equal(ids.homeStage.hidden,true);assert.equal(ids.room.hidden,false);assert.match(ids.events.textContent,/林小禾/);
    for(let label of ["聯繫專業人員","查看專業回覆","完成記錄"])click(ids.events,label);
    ids.finish.onclick();if(day<7)ids.next.onclick();
  }
  assert.equal(new Set(prompts).size,7);assert.equal(ids.next.disabled,true);assert.equal(Game.restore(storage.get("dialysis-life-web-v1")).state.day,7);
});
test("pre-v0.3 patient action replay retains original protagonist and story choice",()=>{
  const {ids}=ui({v:1,actions:[{type:"mode",mode:"patient"},{type:"story",choice:"music"},{type:"visit"}]});
  assert.match(ids.events.textContent,/林小禾/);assert.match(ids.events.textContent,/陳護理師/);assert.match(ids.controls.textContent,/喜歡的旋律/);
  assert.equal(ids.homeStage.hidden,true);assert.equal(ids.room.hidden,false);
});
test("all five static Blender renders use explicit local paths and concept fallback",()=>{
  const {ids}=ui();
  function validate(frame,name){
    assert.equal(frame.className,"character-art");
    const [fallback,render]=frame.children;
    assert.equal(render.src,"assets/characters/"+name+".png");
    assert.equal(render.hidden,true);assert.equal(fallback.hidden,false);
    render.naturalWidth=600;render.onload();
    assert.equal(render.hidden,false);assert.equal(fallback.hidden,true);
    render.onerror();assert.equal(render.hidden,true);assert.equal(fallback.hidden,false);
    render.naturalWidth=0;render.onload();
    assert.equal(render.hidden,true);assert.equal(fallback.hidden,false);
  }
  ids.teamGrid.children.forEach((card,index)=>validate(card.children[0],["chen","chang","lin"][index]));
  for(let [id,kind] of [["P05","ming"],["P06","meiling"]]){
    select(ids.controls,"患者",id);
    validate(find(ids.controls,x=>x.className==="profile").children[0],kind);
  }
});

function saveFile(raw, size = raw.length) {
  return {size, text:async()=>raw};
}
async function chooseFile(ids, raw, size) {
  ids.saveFile.files = [saveFile(raw,size)];
  await ids.saveFile.onchange();
}
const originalSave = {v:1,actions:[{type:"buy",count:2}]};
const incomingSave = {v:1,actions:[{type:"mode",mode:"patient"},{type:"story",choice:"quiet"},{type:"visit"}]};

test("valid import restores progress and persists the previous save as backup", async () => {
  const {ids,storage} = ui(originalSave);
  await chooseFile(ids,JSON.stringify(incomingSave));
  assert.match(ids.events.textContent,/林小禾/);
  assert.equal(ids.saveStatus.textContent,"已載入存檔。");
  assert.deepEqual(JSON.parse(storage.get("dialysis-life-web-v1")),incomingSave);
  assert.deepEqual(JSON.parse(storage.get("dialysis-life-web-v1-backup")),originalSave);
  assert.equal(ids.importSave.disabled,false);
});

test("failed, oversized and cancelled imports preserve existing progress", async () => {
  for (const [settings, raw, size] of [
    [{}, "{", 1],
    [{}, JSON.stringify(incomingSave), Game.maxSaveBytes+1],
    [{confirmImport:false}, JSON.stringify(incomingSave)],
    [{setItemError:"dialysis-life-web-v1"}, JSON.stringify(incomingSave)]
  ]) {
    const {ids,storage} = ui(originalSave,settings);
    const credits = ids.credits.textContent;
    await chooseFile(ids,raw,size);
    assert.deepEqual(JSON.parse(storage.get("dialysis-life-web-v1")),originalSave);
    assert.equal(ids.credits.textContent,credits);
    assert.equal(ids.importSave.disabled,false);
  }
});

test("corrupt primary loads the previous save and reset removes both copies", () => {
  const {ids,storage} = ui(null,{backup:incomingSave,invalidPrimary:true});
  assert.match(ids.events.textContent,/林小禾/);
  assert.match(ids.saveStatus.textContent,/已載入上一份備份/);
  ids.reset.onclick();
  assert.equal(storage.has("dialysis-life-web-v1"),false);
  assert.equal(storage.has("dialysis-life-web-v1-backup"),false);
  assert.match(ids.events.textContent,/尚未安排今日事件/);
});


test("missing primary restores the backup and continues the same visit", () => {
  const {ids,storage} = ui(null,{backup:incomingSave});
  assert.match(ids.events.textContent,/林小禾/);
  assert.match(ids.saveStatus.textContent,/找不到目前存檔，已載入上一份備份/);
  assert.equal(storage.has("dialysis-life-web-v1"),false);
  assert.deepEqual(JSON.parse(storage.get("dialysis-life-web-v1-backup")),incomingSave);

  click(ids.events,"聯繫專業人員");
  const {state,actions,error} = Game.restore(storage.get("dialysis-life-web-v1"));
  assert.equal(error,false);
  assert.equal(state.events.length,1);
  assert.equal(state.events[0].id,"D1-1");
  assert.equal(state.events[0].patient,"P01");
  assert.deepEqual(actions,[...incomingSave.actions,{type:"support",id:"D1-1"}]);
});

test("absence of both saves starts a clean game without a recovery message", () => {
  const {ids,storage} = ui();
  assert.match(ids.events.textContent,/尚未安排今日事件/);
  assert.equal(ids.saveStatus.textContent,"");
  assert.equal(storage.size,0);
});

test("valid primary takes precedence over a valid backup", () => {
  const {ids,storage} = ui(originalSave,{backup:incomingSave});
  assert.match(ids.events.textContent,/尚未安排今日事件/);
  assert.equal(ids.saveStatus.textContent,"");
  assert.deepEqual(JSON.parse(storage.get("dialysis-life-web-v1")),originalSave);
  assert.deepEqual(JSON.parse(storage.get("dialysis-life-web-v1-backup")),incomingSave);
});

test("downloaded JSON can be imported into a separate session", async () => {
  const before = ui(incomingSave);
  before.ids.exportSave.onclick();
  assert.equal(before.downloads.length,1);
  const [download] = before.downloads;
  assert.equal(download.name,"dialysis-life-save-v1.json");
  assert.equal(download.blob.type,"application/json");
  const after = ui();
  await chooseFile(after.ids,await download.blob.text(),download.blob.size);
  assert.deepEqual(JSON.parse(after.storage.get("dialysis-life-web-v1")),incomingSave);
  assert.equal(after.ids.credits.textContent,before.ids.credits.textContent);
  assert.equal(after.ids.events.textContent,before.ids.events.textContent);
});

// Simulated native keyboard traversal. No real browser/CSS/device certification.
function tab(doc,reverse=false){
  const order=[];
  function walk(el){
    if(el.hidden)return;
    if(["button","select"].includes(el.tagName)&&!el.disabled)order.push(el);
    el.children.forEach(walk);
  }
  walk(doc.body);
  const i=order.indexOf(doc.activeElement);
  const n=i<0?(reverse?order.length-1:0):(i+(reverse?-1:1)+order.length)%order.length;
  order[n].focus();return order[n];
}
function enter(doc){
  const b=doc.activeElement;
  assert.equal(b.tagName,"button");assert.equal(b.disabled,false);
  b.onclick({detail:0});
}
function focused(doc,label){
  assert.notEqual(doc.activeElement,doc.body,"focus fell back to body");
  assert.equal(doc.activeElement.textContent,label);
  assert.equal(doc.activeElement.disabled,false);
}
test("keyboard patient flow retains semantic focus through next day",()=>{
  const {doc,ids,modes,storage}=ui();
  assert.equal(doc.activeElement,doc.body);
  tab(doc);assert.equal(tab(doc),modes[1]);enter(doc);
  tab(doc);focused(doc,"聽一首喜歡的歌");
  tab(doc);tab(doc);focused(doc,"安靜地休息一下");enter(doc);
  focused(doc,"安靜地休息一下");
  tab(doc,true);focused(doc,"和朋友聊聊天");tab(doc);tab(doc);
  focused(doc,"前往照護中心");enter(doc);
  focused(doc,"聯繫專業人員");enter(doc);
  focused(doc,"查看專業回覆");enter(doc);
  focused(doc,"完成記錄");enter(doc);
  assert.equal(doc.activeElement,ids.finish);enter(doc);
  assert.equal(doc.activeElement,ids.next);enter(doc);
  focused(doc,"聽一首喜歡的歌");
  const {state,error}=Game.restore(storage.get("dialysis-life-web-v1"));
  assert.equal(error,false);assert.equal(state.day,2);
});
test("keyboard event focus uses the same stable event even with duplicate labels",()=>{
  const save={v:1,actions:[
    {type:"assign",station:0,patient:"P01",staff:"N01"},
    {type:"assign",station:1,patient:"P02",staff:"N02"}
  ]};
  const {doc,ids}=ui(save);
  const action=(index)=>ids.events.children[index].children[1];
  action(1).focus();enter(doc);assert.equal(doc.activeElement,action(1));
  focused(doc,"查看專業回覆");enter(doc);assert.equal(doc.activeElement,action(1));
  enter(doc);assert.equal(doc.activeElement,action(0));focused(doc,"聯繫專業人員");
  enter(doc);enter(doc);enter(doc);assert.equal(doc.activeElement,ids.finish);
});
test("keyboard station and buy focus survive redraw; pointer does not jump to a different control",()=>{
  const {doc,ids,storage}=ui();
  const station=ids.stations.children[2];station.focus();enter(doc);
  assert.equal(doc.activeElement,ids.stations.children[2]);
  const buy=find(ids.controls,e=>e.tagName==="button"&&e.textContent==="補充 5 份物資");
  buy.focus();enter(doc);focused(doc,"補充 5 份物資");
  const assign=find(ids.controls,e=>e.tagName==="button"&&e.textContent==="安排機位 3");
  assign.focus();assign.onclick({detail:1});
  assert.notEqual(doc.activeElement,ids.events.children[0].children[1]);
  assert.equal(Game.restore(storage.get("dialysis-life-web-v1")).state.events[0].station,2);
});
