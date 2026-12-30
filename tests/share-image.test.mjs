import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {score,impactNote} from '../dist/game/core.js';
import {isComplete} from '../dist/game/honor.js';
import {cardFields,ScoreImage,WIDTH,HEIGHT} from '../dist/game/card.js';
import {languages,loadLocale} from '../dist/game/language.js';
import {sendScore,sharePayload,snapshot,restoreRun,postFor,publicURL} from '../dist/game/share.js';

const packs=await Promise.all(Object.keys(languages).map(loadLocale));
const win=score(5,{reason:'ok',power:1});
const ordinary=score(0,{reason:'ok',power:.999});
const data=new Blob([Uint8Array.of(255,216,255,217)],{type:'image/jpeg'});
test('gold is exclusive to a full real strike, including when returning from X',()=>{
 assert.deepEqual([WIDTH,HEIGHT],[1200,675]);
 assert.equal(ordinary.count,107);
 for(const {ui,words} of packs){
  for(const d of [-5.01,-5,0,5,5.01])for(const p of [0,.99999,1]){
   const result=score(d,{reason:'ok',power:p});
   const restored=restoreRun(snapshot({result,order:words}),words);
   const gold=p===1&&Math.abs(d)<=5;
   for(const r of [result,restored.result]){
    assert.equal(isComplete(r),gold);
    const f=cardFields(r,ui);
    assert.equal(f.header,gold?ui.full:ui.resultTitle);
    assert.equal(f.count,String(result.count));
    assert.ok(Object.values(f).every(s=>s&&typeof s==='string'))
   }
  }
 }
 for(const change of [{count:107},{practice:true},{power:.999},{diff:null},{diff:5.01},{reason:'motion'}]){
  assert.equal(isComplete({...win,...change}),false)
 }
});
test('only excluded device motion gets a reason, weak and outside taps stay clean',()=>{
 for(const {ui} of packs){
  for(const reason of ['weak','timeout','motion','ok','practice','missing']){
   const note=impactNote({reason},ui);
   if(reason==='motion')assert.ok(note&&note===ui.shake);else assert.equal(note,'')
  }
  assert.equal(ui.practice,undefined);
  assert.equal(ui.weak,undefined);assert.equal(ui.level,undefined)
 }
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const game=readFileSync(new URL('../dist/game/game.js',import.meta.url),'utf8');
 assert.doesNotMatch(game,/ui\.practice|function practice\(|prepare\(true\)/);
 assert.doesNotMatch(html,/id="(?:rank|steps|powerRow)"/);
 assert.doesNotMatch(game,/ui\.(?:weak|level|outside)|['"](?:rank|steps|powerRow)['"]/);
 assert.match(game,/impactNote\(r,ui\)/);
});
test('the prepared photo and the entire post enter the share call during the tap',async()=>{
 for(const {code,ui,words} of packs)for(const result of [win,ordinary]){
  const card=new ScoreImage();
  assert.ok(await card.prepare(null,result,ui,code,async()=>data));
  const {post}=postFor({result,order:words},ui);
  let calls=0,handed;
  const client={canShare:o=>o.files?.length===1,share:o=>{calls++;handed=o}};
  const task=sendScore(client,card.file,post);
  assert.equal(calls,1);
  assert.equal(handed.text,post);assert.ok(handed.text.endsWith(publicURL));
  assert.deepEqual(Object.keys(handed).sort(),['files','text']);
  assert.equal(handed.files[0],card.file);assert.equal(card.file.type,'image/jpeg');
  assert.equal(card.file.name.includes('gold'),result===win);
  assert.deepEqual(await card.file.arrayBuffer(),await data.arrayBuffer());
  assert.equal(await task,'handed-off');card.clear()
 }
});
test('no text-only automatic redirect on unavailable, denied or cancelled photo handoff',async()=>{
 const f=new File([data],'card.jpg',{type:data.type});
 for(const canShare of [null,()=>false,o=>!o.text,()=>{throw Error()}]){
  let sent=false;
  assert.equal(await sendScore({share:()=>{sent=true},canShare},f,'post'),'manual');
  assert.ok(!sent)
 }
 assert.equal(sharePayload({share(){},canShare:()=>true},null,'post'),null);
 for(const name of ['AbortError','NotAllowedError','DataError','TypeError']){
  let calls=0;
  const client={canShare:()=>true,share(){calls++;throw {name}}};
  assert.equal(await sendScore(client,f,'post'),name==='AbortError'?'cancelled':'manual');
  assert.equal(calls,1)
 }
});
test('late JPEG completion, image allocation failure and retry cannot share a stale card',async()=>{
 const c=new ScoreImage();let done;
 const slow=c.prepare(null,win,null,'ja',()=>new Promise(ok=>done=ok));
 await Promise.resolve();
 assert.ok(await c.prepare(null,ordinary,null,'ja',()=>data));
 done(data);assert.equal(await slow,false);assert.ok(c.file.name.includes('107'));
 const url=c.url;
 assert.equal(await c.prepare(null,win,null,'ja',()=>{throw Error()}),false);
 assert.equal(c.file,null);assert.equal(c.url,null);await assert.rejects(fetch(url));
 assert.ok(await c.prepare(null,win,null,'ja',()=>data));
 assert.ok(c.file.name.includes('gold'));c.clear();assert.equal(c.ready,null)
})

test('photo-only sharing is a separate action when the extension cannot take text plus photo',async()=>{
 const file=new File([data],'joya.jpg',{type:data.type});
 let sent=[];
 const client={canShare:o=>!o.text,share:o=>sent.push(o)};
 assert.equal(await sendScore(client,file,'post'),'manual');
 assert.equal(sent.length,0);
 assert.equal(await sendScore(client,file,null),'handed-off');
 assert.deepEqual(sent,[{files:[file]}]);
 const silent={canShare:()=>true,share:()=>new Promise(()=>{})};
 assert.equal(await sendScore(silent,file,'post',4),'manual');
 assert.equal(await sendScore(client,file,null),'handed-off')
})
