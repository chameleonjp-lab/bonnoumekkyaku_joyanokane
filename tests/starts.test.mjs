import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCounter} from '../dist/game/starts.js';
import {Attempt} from '../dist/game/core.js';
import {publicURL} from '../dist/game/share.js';
const slug='bonnoumekkyaku_joyanokane';
const one={isTrusted:true};
const wait=()=>new Promise(r=>setImmediate(r));
function fixture(url=publicURL){
 const events={},entries=[],storage=Object.create({
  getItem(key){return this[key]},removeItem(key){delete this[key]},setItem(key,v){this[key]=v}
 });
 const site={location:new URL(url),localStorage:storage,crypto,addEventListener:(name,fn)=>events[name]=fn};
 const load=async()=>({recordPlayStart:(name,row)=>{entries.push({name,...row});return true}});
 return {site,events,entries,load,storage}
}
test('only the canonical game can load the Lab sender, not Sites, tests or unrelated routes',async()=>{
 for(const url of ['https://localhost/','https://example.org/'+slug+'/','https://chameleonjp.com/','https://chameleonjp.com/'+slug+'/demo/']){
  const {site,events}=fixture(url);
  let loaded=0;
  createCounter(site,()=>{loaded++})(new Attempt(.5),one);
  await wait();
  assert.equal(loaded,0);
  assert.deepEqual(events,{})
 }
});
test('trusted pull only, once per attempt including a retry, independent of the result',async()=>{
 const {site,events,entries,load}=fixture(publicURL+'index.html?lang=ja');
 const record=createCounter(site,load);
 const a=new Attempt(.5), b=new Attempt(.5);
 await wait();
 assert.equal(entries.length,0);
 record(a,{isTrusted:false});
 assert.equal(entries.length,0);
 assert.ok(a.pull(0));record(a,one);record(a,one);a.expire(9999);
 events.pageshow();events.online();assert.ok(b.pull(20000));record(b,one);await wait();
 assert.equal(entries.length,2);
 assert.notEqual(entries[0].id,entries[1].id);
 assert.ok(entries.every(row=>row.name===slug&&Object.keys(row).sort().join()==='id,name,startedAt'));
 const js=readFileSync('dist/game/game.js','utf8');
 assert.equal(js.match(/recordPull\(/g).length,1);
 assert.match(js,/phase==='ready'&&attempt\.pull\(t\)\)\{[^}]*recordPull\(attempt,e\);/);
 assert.doesNotMatch(js,/previewEnding/);
});
test('offline or failed handoff retains exactly the same receipt across reload',async()=>{
 const {site,storage,events,entries,load}=fixture();
 const record=createCounter(site,async()=>{throw Error('offline')});
 record({},one);
 await wait();
 const [key]=Object.keys(storage);
 const initial=storage[key];
 const rejects=[];
 createCounter(site,async()=>({recordPlayStart:(name,row)=>{rejects.push(row);return false}}));
 await wait();events.online();await wait();
 assert.equal(Object.keys(storage).length,1);
 createCounter(site,load);await wait();
 assert.deepEqual(entries,[{id:key.slice('joya.start.'.length),name:slug,startedAt:Number(initial)}]);
 assert.equal(rejects[0].id,entries[0].id);
 assert.equal(Object.keys(storage).length,0);
 events.online();await wait();assert.equal(entries.length,1)
});
test('blocked storage or crypto never prevents a strike',async()=>{
 const {site,entries,load}=fixture();
 Object.defineProperty(site,'localStorage',{get(){throw Error('blocked')}});
 const fire=createCounter(site,load);fire({},one);await wait();
 assert.equal(entries.length,1);
 site.crypto=undefined;fire({},one);await wait();
 assert.equal(entries.length,1)
});
test('canonical, social image and game share target belong to the reviewed deployment',()=>{
 const html=readFileSync('dist/index.html','utf8');
 assert.equal(publicURL,'https://chameleonjp.com/'+slug+'/');
 assert.ok(html.includes('rel="canonical" href="'+publicURL+'"'));
 for(const property of ['og:image','twitter:image'])assert.ok(html.includes(property+'" content="'+publicURL+'share/joya-bell.jpg"'));
 assert.ok(html.includes('property="og:url" content="'+publicURL+'"'));
 assert.doesNotMatch(html,/github\.io|previewEnding/);
});

function timedFixture(){
 const f=fixture(),tasks=new Map()
 let serial=0
 f.site.setTimeout=(cb,delay)=>{assert.ok(delay>=500);tasks.set(++serial,cb);return serial}
 f.site.clearTimeout=id=>tasks.delete(id)
 async function tick(){
  const job=tasks.entries().next().value
  if(!job)return false
  tasks.delete(job[0]);job[1]();await wait();return true
 }
 return {...f,tasks,tick}
}
test('online overlapping a failed preload does not strand the pull, even without storage',async()=>{
 for(const denied of [false,true]){
  const {site,storage,events,entries,load,tasks,tick}=timedFixture()
  if(denied)Object.defineProperty(site,'localStorage',{get(){throw Error('denied')}})
  const imports=[];let reject
  const record=createCounter(site,n=>{
   imports.push(n)
   return imports.length===1?new Promise((_,no)=>reject=no):load()
  })
  const a={};record(a,one);record(a,one)
  events.online();events.pageshow()
  reject(Error('earlier request failed'));await wait()
  assert.equal(tasks.size,1);assert.equal(entries.length,0)
  await tick();events.online();events.pageshow();await wait()
  assert.deepEqual(imports,[0,1]);assert.equal(entries.length,1)
  assert.equal(tasks.size,0);assert.equal(Object.keys(storage).length,0)
 }
})
test('pending handoff keeps its original ID and timestamp and cannot block later attempts',async()=>{
 const {site,entries,storage,tasks,tick}=timedFixture()
 const register=createCounter(site,async()=>({recordPlayStart:(_,p)=>{
  entries.push(p)
  if(entries.length===1)throw Error('unavailable')
  return entries.length!==3
 }}))
 register({},one);register({},one);await wait()
 assert.equal(entries.length,2);assert.equal(Object.keys(storage).length,1)
 await tick();await tick();assert.equal(tasks.size,0)
 assert.deepEqual(entries[2],entries[0]);assert.deepEqual(entries[3],entries[0])
 assert.notEqual(entries[0].id,entries[1].id);assert.equal(Object.keys(storage).length,0)
})
test('automatic retries stop after three delays; reopening or reconnecting reuses the pending receipt',async()=>{
 const {site,events,storage,entries,tasks,tick}=timedFixture()
 let ready=false
 const record=createCounter(site,async()=>({recordPlayStart:(_,p)=>{entries.push(p);return ready}}))
 record({},one);await wait()
 for(let i=0;i<9;i++)await tick()
 assert.equal(entries.length,4);assert.equal(tasks.size,0);assert.equal(Object.keys(storage).length,1)
 ready=true;events.online();events.pageshow();await wait()
 assert.equal(entries.length,5);assert.equal(new Set(entries.map(p=>JSON.stringify(p))).size,1)
 assert.equal(Object.keys(storage).length,0);assert.equal(tasks.size,0)
})
