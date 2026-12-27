const test=require("node:test"), assert=require("node:assert/strict"),G=require("../../Web/game.js");
const start=()=>G.step(G.initial(),{type:"assign",station:0,patient:"P01",staff:"N01"});
const go=(s,t)=>G.step(s,{type:t,id:s.events[0].id});
test("complete center loop and seven day progression",()=>{let s=start();assert.equal(s.supplies,23); for(let t of ["support","npc","close"])s=go(s,t);assert.equal(s.credits,1300);s=go(s,"close");assert.equal(s.credits,1300);s=G.step(s,{type:"finish"});assert.equal(s.credits,970);assert.equal(G.step(s,{type:"next"}).day,2)});
test("cannot switch mode during care",()=>assert.throws(()=>G.step(start(),{type:"mode",mode:"patient"})));
test("overlapping assignment rejected",()=>assert.throws(()=>G.step(start(),{type:"assign",station:1,patient:"P02",staff:"N01"})));
test("unresolved event cannot close nor finish",()=>{let s=start();assert.throws(()=>go(s,"close"));assert.throws(()=>G.step(s,{type:"finish"}))});
test("patient story is narrative only and own visit",()=>{let s=G.step(G.initial(),{type:"mode",mode:"patient"});s=G.step(s,{type:"story",choice:"music"});s=G.step(s,{type:"visit"});assert.equal(s.story,"music");assert.equal(s.events[0].patient,"P01");assert.throws(()=>G.step(s,{type:"buy",count:1}))});
test("purchase rejects capacity, negatives, fractions",()=>{for(let count of [17,-1,1.5])assert.throws(()=>G.step(G.initial(),{type:"buy",count}));assert.equal(G.step(G.initial(),{type:"buy",count:5}).credits,1110)});
test("save replay and invalid save reset",()=>{let actions=[{type:"mode",mode:"patient"},{type:"visit"}];assert.equal(G.restore(JSON.stringify({v:1,actions})).state.events.length,1);assert.equal(G.restore('{"v":1,"actions":[{"type":"close"}]}').error,true)});
test("day cap",()=>{let s=G.initial();s.day=7;s.ended=true;assert.throws(()=>G.step(s,{type:"next"}))});

test("legacy actions round-trip through 20 save cycles without changing IDs or rewards", () => {
  const actions = [{type:"mode",mode:"patient",extra:"discard"}, {type:"story",choice:"quiet"},
    {type:"visit"}, {type:"support",id:"D1-1"}, {type:"npc",id:"D1-1"}, {type:"close",id:"D1-1"},
    {type:"close",id:"D1-1"}, {type:"finish"}, {type:"next"}];
  let restored = G.restore(JSON.stringify({v:1,actions}));
  assert.equal(restored.error,false);
  assert.equal(restored.state.credits,970);
  assert.equal(restored.state.day,2);
  assert.equal(restored.actions[0].extra,undefined);
  for (let cycle = 0; cycle < 20; cycle++) {
    const current = G.restore(G.encodeSave(restored.actions));
    assert.deepEqual(current,restored);
    restored = current;
  }
});

test("restore rejects oversized, unknown-version and illegal action streams", () => {
  for (const raw of [
    " ".repeat(G.maxSaveBytes+1),
    JSON.stringify({v:2,actions:[]}),
    G.encodeSave([{type:"next"}]),
    G.encodeSave([{type:"constructor"}]),
    G.encodeSave(Array.from({length:G.maxSaveActions+1},()=>({type:"mode",mode:"center"})))
  ]) assert.equal(G.restore(raw).error,true);
  assert.equal(G.restore(G.encodeSave(Array.from({length:501},()=>({type:"mode",mode:"center"})))).error,false);
});
