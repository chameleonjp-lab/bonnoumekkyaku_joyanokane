import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Awakening,DECK,RELEASE,IMPACT,MUSIC,BRUSH,CLOSE,END,fallPose,paintEnding} from '../dist/effects/awakening.js';
import {writing,strokes,WRITTEN} from '../dist/effects/brush.js';
import {motto,contours} from '../dist/type/peace.js';
import {assemble} from '../dist/scene/model.js';
import {V} from '../dist/scene/forge.js';
import {cardFields} from '../dist/game/card.js';
import {score} from '../dist/game/core.js';
import {isComplete} from '../dist/game/honor.js';
import {languages,loadLocale} from '../dist/game/language.js';

test('all 49 strokes have a distinct interval, projected geometry and rest before the cadence',()=>{
 assert.equal(motto,'涅槃寂静');
 assert.equal(contours.length,4);assert.ok(contours.every(path=>path.startsWith('M')&&path.length>1200));
 assert.deepEqual(strokes.map(x=>x.length),[10,14,11,14]);assert.equal(writing.length,49);
 assert.ok(MUSIC<BRUSH&&BRUSH+WRITTEN<CLOSE&&CLOSE+4150<END);
 let end=-1;
 for(const line of writing){
  assert.ok(line.start>end);assert.ok(line.duration>=68&&line.length>0);
  assert.ok(line.points.every(n=>n>=0&&n<=100));assert.equal(line.points.length%2,0);
  end=line.end
 }
});
test('the bronze settles on the planks without crossing them at any millisecond',()=>{
 assert.ok(Math.abs(IMPACT-RELEASE-472.5)<1);
 assert.ok(fallPose(RELEASE).y===0);
 assert.equal(fallPose(IMPACT).y,DECK);assert.equal(fallPose(IMPACT).shock,1);
 for(let ms=0;ms<2600;ms++){
  const pose=fallPose(ms);
  assert.ok(Object.values(pose).every(x=>typeof x==='boolean'||Number.isFinite(x)));
  assert.ok(pose.y>=DECK-.000001&&pose.y<=0);
  if(ms>=IMPACT+120)assert.equal(pose.y,DECK);
  if(ms>=IMPACT&&ms<=IMPACT+120)assert.ok(pose.y<=DECK+10.39);
  if(ms<IMPACT)assert.ok(pose.y<=fallPose(ms-1).y);
  assert.equal(fallPose(ms,true).shock,0);
  assert.ok(Math.abs(pose.dx)<.023&&Math.abs(pose.dy)<.029)
 }
});
test('actual mesh lip is in frame above the wood in every aspect; ropes, camera and bell reset on replay',()=>{
 const model=assemble(),{bell,cam,swing,hangers}=model;
 bell.geometry.computeBoundingBox();assert.equal(bell.geometry.boundingBox.min.y,0);
 for(let [w,h] of [[320,568],[390,844],[402,874],[430,932],[402,687],[402,610]]){
  model.frame(w,h);
  for(let cpu of [false,true]){
   let prior=-10;
   for(let ms of [0,610,685,854,958,1010,1070,IMPACT,IMPACT+47,IMPACT+280]){
    const p=fallPose(ms,false,cpu);model.pose(p.travel,p.light,0,p);
    bell.updateMatrixWorld(true);
    const front=bell.localToWorld(V(0,0,508));assert.ok(front.y>=DECK-.000001);
    const rimY=-front.clone().project(cam).y;
    if(ms<=IMPACT)assert.ok(rimY>=prior,'the bronze should not lift at release');
    prior=rimY;
    if(ms===IMPACT){
     assert.equal(front.y,DECK);
     const py=(1-front.project(cam).y)*.5;
     assert.ok(py>.65&&py<.81,'visible deck below lip '+py);
     assert.ok(!swing.visible&&hangers.every(h=>!h.mesh.visible));
    }
   }
   model.pose(96);assert.ok(swing.visible&&hangers.every(h=>h.mesh.visible));
   assert.equal(bell.position.y,0);assert.equal(bell.scale.z,1);assert.equal(Math.abs(cam.rotation.x),0);
   assert.equal(model.temple.material.uniforms.gap.value,1095)
  }
 }
});
test('long frames never lose a landing, stroke, or drum and flute ending; motion is optional',()=>{
 globalThis.Path2D=class Path{};
 const c=new Proxy({createRadialGradient:()=>c,createLinearGradient:()=>c},{get:(o,k)=>o[k]??(()=>{})});
 for(let gap of [8,16,33,98,310,1010])for(const music of [true,false]){
  const a=new Awakening(),log=[];
  const audio={cue:(name)=>{log.push(name);return true}};
  let frames=0,ink=0;
  for(;frames<3000;frames++){
   const done=a.next(gap,audio,music);
   if(a.age===IMPACT)assert.deepEqual(log,['landing']);
   if(a.stroke!==ink){assert.equal(a.stroke,ink+1);ink++}
   if(gap===98)paintEnding({w:402,h:874,c,lite:true,reduce:!music},{x:201,y:631,rx:139,ry:29},a.age);
   if(done)break
  }
  assert.ok(frames<3000);
  assert.equal(log.filter(x=>x==='landing').length,1);
  assert.equal(log.filter(x=>x==='stillness').length,+music);
  assert.equal(log.filter(x=>x.startsWith('stroke')).length,49);
  assert.equal(log.filter(x=>x==='cadence').length,1);
  assert.equal(log.at(-1),'cadence')
 }
});
test('suspended audio resumes at the correct tail, and missing assets never trap the player',()=>{
 const e=new Awakening(),calls=[];
 const quiet={cue:(...args)=>{calls.push(args);return false},hit:()=>false};
 e.age=IMPACT+MUSIC+1024;e.resume(quiet,true);
 assert.deepEqual(calls.map(a=>[a[0],Math.round(a[4])]),[['landing',MUSIC+1024],['stillness',1024]]);
 calls.length=0;e.age=IMPACT+CLOSE+2320;e.resume(quiet,false);
 assert.deepEqual(calls.map(a=>[a[0],Math.round(a[4])]),[['cadence',2320]]);
 const other=new Awakening();
 let ended=false;
 for(let tick=0;tick<1000&&!ended;tick++)ended=other.next(60,quiet,true);
 assert.ok(ended);
 for(let n of ['landing','stillness','stroke0','stroke1','stroke2','cadence']){
  const clip=readFileSync(new URL('../dist/sfx/'+n+'.mp3',import.meta.url));
  assert.ok(clip.length>1000&&clip.length<120000)
 }
});
test('only verified perfect results carry the same motto on all localized cards',async()=>{
 for(const lang of Object.keys(languages)){
  const {ui}=await loadLocale(lang);
  for(const d of [0,5,-5,5.001,34,110])for(const power of [0,.999,1]){
   const r=score(d,{power,reason:'ok'});
   assert.equal(cardFields(r,ui).inscription,isComplete(r)?motto:undefined)
  }
 }
 const game=readFileSync(new URL('../dist/game/game.js',import.meta.url),'utf8');
 assert.match(game,/if\(isComplete\(r\)\)startEnding\(\);else finish\(\)/)
})
