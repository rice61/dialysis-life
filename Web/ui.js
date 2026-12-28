"use strict";
const G=DialysisGame, $=id=>document.getElementById(id), key="dialysis-life-web-v1";
const backupKey = key + "-backup";
let restored = {state:G.initial(), actions:[], error:false};
let saveStatus = "";
try {
 const saved = localStorage.getItem(key);
 if (saved !== null) restored = G.restore(saved);
 if (saved === null || restored.error) {
  const backup = localStorage.getItem(backupKey);
  if (backup !== null || restored.error) {
   const previous = G.restore(backup);
   if (previous.error) {
    saveStatus = "目前與備份存檔都無法讀取，已開啟新遊戲。";
   } else {
    restored = previous;
    saveStatus = saved === null
     ? "找不到目前存檔，已載入上一份備份。"
     : "目前存檔損毀，已載入上一份備份。";
   }
  }
 }
} catch {
 saveStatus = "目前無法讀取本機儲存，可使用匯出存檔保留進度。";
}
let s=restored.state, actions=restored.actions, selected=0, camera=0, patient="P01",staff="N01";
const cast=[
 {name:"林小禾",detail:"喜歡音樂與散步。"},
 {name:"陳秋",detail:"喜歡照料陽台的植物。"},
 {name:"周雨",detail:"想讀完最近買的小說。"},
 {name:"方晴",detail:"喜歡和朋友分享日常。"},
 {name:"阿明",detail:"58 歲，喜歡老歌與園藝。",portrait:"ming"},
 {name:"美玲",detail:"62 歲，喜歡編織與拍照。",portrait:"meiling"},
 {name:"李心",detail:"常用筆記記下生活的小事。"},
 {name:"王青",detail:"喜愛街坊故事與旅行照片。"}
];
const team=[
 {id:"N01",name:"陳護理師",portrait:"chen"},
 {id:"N02",name:"張護理師",portrait:"chang"},
 {id:"NPC",name:"林醫師",portrait:"lin"}
];
const names=cast.map(person=>person.name);
const statusNames={waiting:"待關懷",referred:"專業人員接手",resolved:"已收到回覆",closed:"已記錄"};
const storyNames={music:"聽一首喜歡的歌",friend:"和朋友聊聊天",quiet:"安靜地休息一下"};
const storyPrompts=[
 "晨光從窗簾間透進來。小禾把今天的行程寫進日記，想為自己留一些時間。",
 "窗外的城市慢慢熱鬧起來。小禾想起昨天與朋友聊過的小事。",
 "今天的天氣有點陰，小禾想在出門前做一件自己喜歡的事。",
 "茶几上放著沒讀完的書。小禾決定先停一停，感受自己的生活節奏。",
 "手機裡有一則朋友傳來的訊息。小禾想用自己的方式回應這個平凡的早晨。",
 "翻開日記，小禾發現日常裡有不少值得記下來的片刻。",
 "又過了一週。小禾看向窗外，想把這段時間的心情留給未來的自己。"
];
const storyResponses={music:"喜歡的旋律陪小禾度過了一段自在的時間。",friend:"聊天讓小禾有機會分享自己的近況，也聽見朋友的故事。",quiet:"小禾留了一點獨處時間，不必急著為每一刻安排事情。"};
function persistSave(nextActions, previousActions) {
 localStorage.setItem(backupKey, G.encodeSave(previousActions));
 localStorage.setItem(key, G.encodeSave(nextActions));
}
// Stable semantic targets are rebuilt together with the controls. Only keyboard/
// assistive activation requests focus; pointer input never triggers a scroll jump.
const focusTargets = new Map();
const keyboardActivation = event => event?.detail === 0;
function actionFocus(action) {
 const pending = G.active(s).filter(e => s.mode === "center" || e.patient === "P01");
 const eventKey = id => "event:" + id;
 switch (action.type) {
  case "story": return ["story:" + action.choice];
  case "visit": case "assign": return [eventKey(s.events[s.events.length-1].id)];
  case "support": case "npc": return [eventKey(action.id)];
  case "close": return ["finish", ...pending.map(e=>eventKey(e.id))];
  case "buy": return ["buy"];
  case "finish": return ["next", "mode:" + s.mode];
  case "next": return [s.mode === "patient" ? "story:music" : "assign"];
  default: return [];
 }
}
function perform(action, event) {
 try {
  if (actions.length >= G.maxSaveActions) throw Error("存檔已達操作筆數上限，請先匯出存檔。");
  const nextState = G.step(s, action);
  const nextActions = [...actions, action];
  try {
   persistSave(nextActions, actions);
   $("message").textContent = "已記錄";
  } catch {
   $("message").textContent = "本機儲存失敗，請先匯出存檔再關閉頁面。";
  }
  s = nextState;
  actions = nextActions;
  render(keyboardActivation(event) ? actionFocus(action) : []);
 } catch (error) {
  $("message").textContent = error.message;
 }
}
function exportSave() {
 let url;
 try {
  url = URL.createObjectURL(new Blob([G.encodeSave(actions)], {type:"application/json"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "dialysis-life-save-v1.json";
  document.body.append(link);
  try { link.click(); } finally { link.remove(); }
  $("saveStatus").textContent = "已送出存檔下載。";
 } catch {
  $("saveStatus").textContent = "無法下載存檔，請保持頁面開啟。";
 } finally {
  if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
 }
}
async function importSave() {
 const input = $("saveFile");
 const file = input.files?.[0];
 input.value = "";
 if (!file) return;
 input.disabled = true;
 $("importSave").disabled = true;
 try {
  if (file.size > G.maxSaveBytes) {
   $("saveStatus").textContent = "檔案超過 512 KB，原有進度已保留。";
   return;
  }
  const imported = G.restore(await file.text());
  if (imported.error) {
   $("saveStatus").textContent = "無法讀取這份存檔，原有進度已保留。";
   return;
  }
  if (!confirm("要將本機遊戲進度換成這份存檔嗎？目前進度會先備份。")) return;
  persistSave(imported.actions, actions);
  s = imported.state;
  actions = imported.actions;
  selected = 0;
  $("saveStatus").textContent = "已載入存檔。";
  render();
 } catch {
  $("saveStatus").textContent = "匯入未完成，原有進度已保留。";
 } finally {
  input.disabled = false;
  $("importSave").disabled = false;
 }
}
function button(label,fn,cls,focusKey){let b=document.createElement("button");b.textContent=label;b.onclick=fn;if(cls)b.className=cls;if(focusKey)focusTargets.set(focusKey,b);return b}
function text(tag,value,cls){let e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e}
function select(label,options,value,change){let l=text("label",label),e=document.createElement("select");options.forEach(([v,t])=>{let o=document.createElement("option");o.value=v;o.textContent=t;e.append(o)});e.value=value;e.onchange=()=>change(e.value);l.append(e);return l}
// Original local model renders; use a text initial when a render cannot load.
const characterRenders=Object.freeze({
 ming:"assets/characters/ming.png",meiling:"assets/characters/meiling.png",
 chen:"assets/characters/chen.png",lin:"assets/characters/lin.png",chang:"assets/characters/chang.png"
});
function avatar(person){
 const a=text("span",person.name.slice(-1),"avatar"+(person.portrait?" "+person.portrait:""));
 a.setAttribute("aria-hidden","true");
 const src=characterRenders[person.portrait];if(!src)return a;
 const frame=document.createElement("span");frame.className="character-art";
 frame.setAttribute("aria-hidden","true");frame.setAttribute("title","角色美術預覽（靜態圖）");
 const image=document.createElement("img");image.className="character-render";image.alt="";image.decoding="async";image.hidden=true;
 const showFallback=()=>{image.hidden=true;a.hidden=false};
 const showRender=()=>{if(image.naturalWidth>0){image.hidden=false;a.hidden=true}else showFallback()};
 image.onload=showRender;image.onerror=showFallback;
 frame.append(a,image);image.src=src;
 if(image.complete)showRender();
 return frame;
}
function profile(target,person){let info=document.createElement("div");info.append(text("p",person.name+"（虛構人物）"),text("small",person.detail));target.replaceChildren(avatar(person),info)}
function updateTeam(){
 const g=$("teamGrid");g.replaceChildren();
 for(let person of team){
  const card=document.createElement("div");card.className="team-member";
  const info=document.createElement("div");
  info.append(text("p",person.name),text("small",person.id==="NPC"?"專業支援":G.active(s).some(e=>e.staff===person.id)?"服務中":"可安排"));
  card.append(avatar(person),info);g.append(card);
 }
}
function render(focusKeys=[]){
 focusTargets.clear();
 $("day").textContent="第 "+s.day+" / 7 日"+(s.ended?" · 已結算":"");
 $("credits").textContent=s.credits.toLocaleString("zh-TW");$("supplies").textContent=s.supplies;
 $("done").textContent=s.events.filter(x=>x.status==="closed").length+" 件";
 document.querySelectorAll("[data-mode]").forEach(b=>{b.setAttribute("aria-pressed",b.dataset.mode===s.mode);b.disabled=s.started&&!s.ended;focusTargets.set("mode:"+b.dataset.mode,b)});
 const isHome=s.mode==="patient"&&!s.started;
 if(s.mode==="patient")selected=0;
 $("homeStage").hidden=!isHome;$("room").hidden=isHome;$("rotate").hidden=isHome;$("stations").hidden=isHome;$("team").hidden=s.mode==="patient";
 $("sceneTitle").textContent=isHome?"小禾的家":"晨光照護中心";
 $("sceneSubtitle").textContent=isHome?"日常故事":"原創診所 · 虛構設備";
 let stations=$("stations");stations.replaceChildren();
 for(let i=0;i<4;i++){
  let e=G.active(s).find(x=>x.station===i);let b=button("機位 "+(i+1),event=>{selected=i;render(keyboardActivation(event)?["station:"+i]:[])},null,"station:"+i);
  b.setAttribute("aria-pressed",i===selected);b.disabled=s.mode==="patient"&&i!==0;
  b.append(text("small",e?"使用中":s.counts[i]>=2?"滿班":"可安排"));stations.append(b)
 }
 updateTeam();
 let c=$("controls");c.replaceChildren();$("modeTitle").textContent=s.mode==="center"?"安排照護服務":"小禾的日常";
 if(s.mode==="center"){
  c.append(text("p","選擇機位、患者與工作人員。","subtle"));
  let fields=document.createElement("div"),pv=document.createElement("div");
  fields.className="field-row";pv.className="profile";
  fields.append(select("患者",G.roster.map((id,i)=>[id,names[i]]),patient,v=>{patient=v;profile(pv,cast[G.roster.indexOf(v)])}),select("工作人員",team.slice(0,2).map(x=>[x.id,x.name]),staff,v=>staff=v));
  profile(pv,cast[G.roster.indexOf(patient)]);c.append(fields,pv);
  let a=document.createElement("div");a.className="actions";let b=button("安排機位 "+(selected+1),event=>perform({type:"assign",station:selected,patient,staff},event),"primary","assign");
  b.disabled=s.ended;a.append(b);b=button("補充 5 份物資",event=>perform({type:"buy",count:5},event),null,"buy");b.disabled=s.ended;a.append(b);c.append(a)
 }else{
  let box=document.createElement("div");box.className="story";
  box.append(text("p",storyPrompts[s.day-1]),text("p","今天，你想如何陪伴自己？","subtle"));
  const choices=document.createElement("div");choices.className="story-choice";
  for(let [v,t] of Object.entries(storyNames)){let b=button(t,event=>perform({type:"story",choice:v},event),null,"story:"+v);b.disabled=s.started||s.ended;b.setAttribute("aria-pressed",s.story===v);choices.append(b)}
  box.append(choices);
  if(s.story)box.append(text("p",storyResponses[s.story],"story-feedback"));
  c.append(box);let b=button("前往照護中心",event=>perform({type:"visit"},event),"primary","visit");b.disabled=s.started||s.ended;c.append(b)
 }
 let ev=$("events");ev.replaceChildren();let list=s.events.filter(e=>s.mode==="center"||e.patient==="P01");
 if(!list.length)ev.append(text("p","尚未安排今日事件。","subtle"));
 for(let e of list){
  let row=document.createElement("div");row.className="event";let d=document.createElement("div"),member=team.find(t=>t.id===e.staff);
  d.append(text("p",names[G.roster.indexOf(e.patient)]+" · 機位 "+(e.station+1)),text("small",statusNames[e.status]+" · "+member.name));
  if(e.status==="resolved"||e.status==="closed")d.append(text("small","林醫師與照護團隊已在故事中接手。"));
  row.append(d);
  let next={waiting:["聯繫專業人員","support"],referred:["查看專業回覆","npc"],resolved:["完成記錄","close"]}[e.status];
  if(next)row.append(button(next[0],event=>perform({type:next[1],id:e.id},event),"primary","event:"+e.id));ev.append(row)
 }
 $("finish").disabled=s.ended||!s.started||G.active(s).length>0;$("next").disabled=!s.ended||s.day>=7;draw();
 focusTargets.set("finish",$("finish"));focusTargets.set("next",$("next"));
 for(const focusKey of focusKeys){
  const target=focusTargets.get(focusKey);
  if(target&&!target.disabled&&!target.hidden){target.focus();break}
 }
}
const canvas=$("room"),ctx=canvas.getContext("2d");
function drawGraybox(){
 const W=canvas.width,H=canvas.height;ctx.clearRect(0,0,W,H);let bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,"#d6e7df");bg.addColorStop(1,"#eff1e6");ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 // Original 3D cuboid geometry projected orthographically into the Canvas; no external assets.
 let objects=[],layer=0;const add=(x,y,z,w,d,h,color)=>objects.push({x,y,z,w,d,h,color,layer});
 add(0,0,-.22,12,9,.22,"#c5cdbd");
 for(let x=0;x<12;x++)for(let y=0;y<9;y++)if((x+y)%2===0)add(x+.01,y+.01,.002,.98,.98,.008,"#dce5d8");
 layer=1; add(0,0,0,12,.22,2.7,"#e9e4d8");add(camera?.02:11.75,.22,0,.22,8.75,2.7,"#e9e4d8");
 for(let x of [1.0,4.0,7.0,10.0]){add(x,.23,1.05,1.6,.12,1.3,"#93c3c0");add(x+.73,.36,1.05,.1,.08,1.3,"#f1f1e3")}
 layer=2;
 for(let i=0;i<4;i++){let x=1.1+(i%2)*5.7,y=1.1+Math.floor(i/2)*4.0;let busy=G.active(s).find(e=>e.station===i);add(x-.22,y-.22,.03,3.55,2.68,.05,selected===i?"#c8dfc9":"#d6ded1");
 add(x+.25,y+.35,.08,1.1,1.65,.18,"#b0bdb1");add(x+.26,y+.47,.28,1.08,1.35,.32,busy?"#99b8b6":"#88aaa6");add(x+.30,y+1.42,.54,1.0,.35,.65,busy?"#99b8b6":"#88aaa6");
 add(x+.14,y+.58,.52,.18,.8,.15,"#e6e3d6");add(x+1.30,y+.58,.52,.18,.8,.15,"#e6e3d6");
 add(x+1.85,y+.92,.04,.88,.82,1.23,"#f2ede2");add(x+1.95,y+.86,.94,.68,.08,.37,busy?"#5b8c84":"#a7bfbb");add(x+1.98,y+.78,.98,.08,.06,.08,"#cde7ce");
 if(busy){add(x+.51,y+.69,.62,.57,.86,.28,"#ddc2a1");add(x+.60,y+1.3,.90,.39,.31,.35,"#c9a181");}
 }
 add(5.1,3.9,.03,1.7,1.1,.85,"#c3ab88");add(5.02,3.86,.88,1.86,1.16,.10,"#f5e8d1");add(5.6,4.35,.98,.68,.13,.42,"#628780");
 add(10.35,5.94,.04,1.1,2.3,1.65,"#a9bca8");add(10.30,5.94,1.68,1.2,2.35,.09,"#e6decc");
 for(let [x,y] of [[.8,7.9],[10.8,.7]]){add(x,y,0,.55,.55,.45,"#c6a990");add(x+.10,y+.10,.43,.35,.35,.94,"#6c9272");add(x-.10,y-.10,.83,.7,.7,.36,"#81a987")}
 let angle=camera?Math.PI*.26:-Math.PI*.24, cos=Math.cos(angle),sin=Math.sin(angle),scale=48;
 const rot=(x,y)=>[cos*(x-6)-sin*(y-4.5),sin*(x-6)+cos*(y-4.5)];
 function project(x,y,z){let [a,b]=rot(x,y);return [W/2+a*scale,H*.57+b*scale*.52-z*scale]}
 function shade(hex,k){let v=parseInt(hex.slice(1),16);return "#"+[v>>16&255,v>>8&255,v&255].map(n=>Math.round(n*k).toString(16).padStart(2,"0")).join("")}
 const faces=[];for(let o of objects){const {x,y,z,w,d,h,color}=o;let p=[[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z],[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]];for(let [indices,k] of [[[0,1,5,4],.84],[[1,2,6,5],.91],[[2,3,7,6],.93],[[3,0,4,7],.80],[[4,5,6,7],1]]){let coords=indices.map(i=>p[i]);let depth=coords.reduce((a,v)=>a+rot(v[0],v[1])[1]+v[2]*.08,0)/4;faces.push({coords,depth,layer:o.layer,color:shade(color,k)})}}
 faces.sort((a,b)=>a.layer-b.layer||a.depth-b.depth);for(let f of faces){ctx.beginPath();f.coords.forEach((p,i)=>{let q=project(...p);i?ctx.lineTo(...q):ctx.moveTo(...q)});ctx.closePath();ctx.fillStyle=f.color;ctx.fill()}
 for(let i=0;i<4;i++){let x=1.1+i%2*5.7,y=1.1+Math.floor(i/2)*4;let [a,b]=project(x+1.3,y+.05,1.65);ctx.beginPath();ctx.arc(a,b,18,0,Math.PI*2);ctx.fillStyle=selected===i?"#246452":"#ffffff";ctx.fill();ctx.fillStyle=selected===i?"white":"#31584a";ctx.font="600 17px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(i+1),a,b)}
}
// The visual layer displays original Blender renders. Game state stays live in overlays.
const visualViews=Array.isArray(window.DL_CLINIC_VIEWS)?window.DL_CLINIC_VIEWS:[];
const visualImages=visualViews.map(v=>{let img=new Image();img.onload=()=>{if(visualImages[camera]===img)draw()};img.src=v.image;return img});
function draw(){
 const img=visualImages[camera],v=visualViews[camera];
 if(!img||!img.complete||!img.naturalWidth||!v){drawGraybox();return}
 const W=canvas.width,H=canvas.height;ctx.clearRect(0,0,W,H);
 ctx.drawImage(img,0,0,W,H);
 for(let i=0;i<4;i++){
  let busy=G.active(s).some(e=>e.station===i),full=s.counts[i]>=2;
  let [u,w]=v.anchors[i],x=u*W,y=w*H;
  ctx.save();ctx.shadowColor="#14332855";ctx.shadowBlur=10;ctx.shadowOffsetY=3;ctx.beginPath();ctx.arc(x,y,20,0,Math.PI*2);ctx.fillStyle=i===selected?"#246452":busy?"#dba35b":"#fffdf6";ctx.fill();ctx.shadowBlur=0;ctx.lineWidth=i===selected?4:2;ctx.strokeStyle=i===selected?"#fffdf6":"#d4e2d7";ctx.stroke();ctx.fillStyle=i===selected?"#fff":"#173d38";ctx.font="700 18px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(i+1),x,y);if(busy||full){ctx.beginPath();ctx.arc(x+14,y-14,6,0,Math.PI*2);ctx.fillStyle=busy?"#e8b85e":"#8baca0";ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.stroke()}ctx.restore();
 }
}
canvas.addEventListener("click",e=>{if(s.mode==="patient")return;let v=visualViews[camera];if(!v)return;let r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*canvas.width,y=(e.clientY-r.top)/r.height*canvas.height;let i=v.anchors.findIndex(([u,w])=>Math.hypot(u*canvas.width-x,w*canvas.height-y)<40);if(i>=0){selected=i;render()}});
document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>perform({type:"mode",mode:b.dataset.mode}));
$("rotate").onclick=()=>{camera=1-camera;draw()};$("finish").onclick=event=>perform({type:"finish"},event);$("next").onclick=event=>perform({type:"next"},event);
$("exportSave").onclick = exportSave;
$("importSave").onclick = () => $("saveFile").click();
$("saveFile").onchange = importSave;
$("reset").onclick = () => {
 if (!confirm("確定重新開始？會清除本機遊戲進度。")) return;
 try {
  localStorage.removeItem(backupKey);
  localStorage.removeItem(key);
 } catch {
  $("saveStatus").textContent = "無法清除本機存檔，請先匯出進度。";
  return;
 }
 s = G.initial();
 actions = [];
 selected = 0;
 $("message").textContent = "已重新開始";
 $("saveStatus").textContent = "";
 render();
};
$("saveStatus").textContent = saveStatus;
render();
