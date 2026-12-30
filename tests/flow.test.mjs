import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Effects,levels} from '../dist/effects/effects.js';
import words from '../dist/data/words.js';
import {letter} from '../dist/effects/ink.js';
import {stageFor,stages,schedule} from '../dist/game/core.js';
globalThis.Path2D=class Path{moveTo(){}lineTo(){}closePath(){}};
globalThis.window={devicePixelRatio:2};
const brush=new Proxy({createRadialGradient:()=>brush,createLinearGradient:()=>brush},{get:(b,k)=>b[k]??(()=>{})});
test('actual brush contours split into pieces for every distinct character',()=>{
 for(let ch of new Set(words.map(w=>w.short).join('')))assert.ok(letter(ch).parts.length>=4,ch)
});
test('all ten effect levels and the complete 108-word chain render in order even at low cadence',()=>{
 for(let count of [...stages,108]){
  let fx=new Effects({getContext:()=>brush});
  fx.resize(390,844,{boss:[195,411],ink:[195,303],moon:[36,305],lamps:[]});
  let run={order:words,plan:schedule(count),result:{count,level:stageFor(count)}};
  let order=[],seen=[],frames=0;
  const breakWord=fx.breakWord.bind(fx);
  fx.breakWord=(t,i,l)=>{assert.equal(fx.glyph,i);order.push(i);breakWord(t,i,l)};
  for(let age=0;age<run.plan.duration+2000;age+=39){
   fx.paint(age,age,run);frames++;
   if(seen.at(-1)!==fx.glyph)seen.push(fx.glyph);
   assert.ok(fx.fx.length<=560);
   if(fx.done===count)break
  }
  assert.deepEqual(order,Array.from({length:count},(_,i)=>i));assert.deepEqual(order,seen);
  assert.ok(frames>=count*2);assert.equal(fx.level,run.result.level);
  if(fx.level>1)assert.ok(levels[fx.level].sparks>levels[fx.level-1].sparks)
 }
});
import {effectAge} from '../dist/game/core.js';
test('no deadlocks at clock cap: visible word before break, including late and identical frames at any step',()=>{
 const plan=schedule(108),result={level:10,count:108};
 for(let gaps of [[5000],[16,270,0,430,37],[60,90,92,130,250,1000],[39,40,83,0,19,4000]]){
  let fx=new Effects({getContext:()=>brush});
  fx.lite=true;fx.resize(390,844,{boss:[195,411],ink:[195,303],moon:[29,312],lamps:[]});
  let age=0,shown=[],broken=[];
  const breakWord=fx.breakWord.bind(fx);
  fx.breakWord=(t,i,l)=>{assert.ok(shown.includes(i));broken.push(i);breakWord(t,i,l)};
  for(let frame=0;frame<575&&age<plan.duration;frame++){
    age=effectAge(age,gaps[frame%gaps.length],plan,fx.done);
    fx.paint(age,age,{result,plan,order:words});
    if(fx.glyph!==shown.at(-1))shown.push(fx.glyph);
  }
  assert.ok(age>=plan.duration);assert.equal(fx.done,108);
  assert.deepEqual(broken,Array.from({length:108},(_,i)=>i));
  assert.deepEqual(shown,broken)
 }
});
