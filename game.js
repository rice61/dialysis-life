(function(root){
"use strict";
const initial=()=>({day:1,mode:"center",credits:1200,supplies:24,started:false,ended:false,events:[],counts:[0,0,0,0],serial:1,story:null});
const roster=Array.from({length:8},(_,i)=>"P"+String(i+1).padStart(2,"0"));
const fail=(m)=>{throw new Error(m)};
const active=s=>s.events.filter(e=>e.status!=="closed");
function step(previous,a){
 const s=JSON.parse(JSON.stringify(previous)); if(!a || typeof a.type!=="string") fail("無效操作");
 const open=(station,patient,staff)=>{
  if(s.ended || !Number.isInteger(station)||station<0||station>3||s.counts[station]>=2)fail("該機位目前無可用時段");
  if(s.supplies<=0)fail("物資不足，請先補充");
  if(!roster.includes(patient)||!["N01","N02"].includes(staff))fail("請選擇人物與工作人員");
  if(active(s).some(e=>e.station===station||e.patient===patient||e.staff===staff))fail("機位、人物或工作人員已在服務中");
  s.events.push({id:"D"+s.day+"-"+s.serial++,station,patient,staff,status:"waiting"});s.counts[station]++;s.supplies--;s.started=true;
 };
 switch(a.type){
 case "mode": if(!["center","patient"].includes(a.mode)||s.started&&!s.ended)fail("請先完成當日事件");s.mode=a.mode;break;
 case "assign":if(s.mode!=="center")fail("中心模式限定");open(a.station,a.patient,a.staff);break;
 case "story":if(s.mode!=="patient"||s.started||s.ended||!["music","friend","quiet"].includes(a.choice))fail("目前無法選擇");s.story=a.choice;break;
 case "visit":if(s.mode!=="patient"||s.started)fail("今天已安排");open(0,"P01","N01");break;
 case "support":case "npc":case "close":{
  const e=s.events.find(e=>e.id===a.id);if(!e||s.mode==="patient"&&e.patient!=="P01")fail("事件不存在");
  const before={support:"waiting",npc:"referred",close:"resolved"}[a.type];
  if(a.type==="close"&&e.status==="closed")return s;
  if(e.status!==before)fail("先完成上一階段");
  e.status={support:"referred",npc:"resolved",close:"closed"}[a.type];
  if(a.type==="close")s.credits+=100;break;
 }
 case "buy":if(s.mode!=="center"||s.ended||!Number.isInteger(a.count)||a.count<=0||s.supplies+a.count>40||s.credits<a.count*18)fail("無法補充物資");s.supplies+=a.count;s.credits-=a.count*18;break;
 case "finish":if(s.ended)return s;if(!s.started||active(s).length)fail("請完成所有待處理事件");s.credits-=330;s.ended=true;break;
 case "next":if(!s.ended||s.day>=7)fail("無法進入下一天");s.day++;s.started=false;s.ended=false;s.events=[];s.counts=[0,0,0,0];s.serial=1;s.story=null;break;
 default:fail("無效操作");
 }
 return s;
}
const saveVersion = 1;
const maxSaveBytes = 512 * 1024;
const maxSaveActions = 10000;
const actionFields = new Map([
 ["mode", ["mode"]], ["assign", ["station", "patient", "staff"]],
 ["story", ["choice"]], ["buy", ["count"]],
 ["support", ["id"]], ["npc", ["id"]], ["close", ["id"]],
 ["visit", []], ["finish", []], ["next", []]
]);
function encodeSave(actions) {
 return JSON.stringify({v:saveVersion, actions});
}
function restore(raw) {
 try {
  if (typeof raw !== "string" || raw.length > maxSaveBytes) throw Error("檔案大小超過上限");
  const save = JSON.parse(raw);
  if (save?.v !== saveVersion || !Array.isArray(save.actions) || save.actions.length > maxSaveActions) {
   throw Error("存檔版本、格式或操作筆數無效");
  }
  let state = initial();
  const actions = [];
  for (const entry of save.actions) {
   const fields = actionFields.get(entry?.type);
   if (!fields) throw Error("無效操作");
   const action = {type:entry.type};
   for (const field of fields) action[field] = entry[field];
   state = step(state, action);
   actions.push(action);
  }
  return {state,actions,error:false};
 } catch {
  return {state:initial(),actions:[],error:true};
 }
}
const api={initial,step,restore,encodeSave,maxSaveBytes,maxSaveActions,roster,active};if(typeof module!=="undefined")module.exports=api;else root.DialysisGame=api;
})(typeof globalThis!=="undefined"?globalThis:this);
