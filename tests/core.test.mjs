import {test} from 'node:test';
import assert from 'node:assert/strict';
import words from "../dist/data/words.js";
import {shuffle,resultText,PASS,PULL,Attempt,impact,gauge,sample,MAX_STRENGTH,stageFor,schedule,score,targetAfter,timing,epochTime} from '../dist/game/core.js';
import {levels} from '../dist/effects/effects.js';
export function trace(peak=5.5,tap=1000,step=16,gravity=0,delay=0){
 return Array.from({length:Math.ceil(570/step)},(_,j)=>{
  let dt=step*(j-Math.floor(370/step));
  return {type:gravity?'accelerationIncludingGravity':'acceleration',t:tap+dt,x:0,y:0,z:gravity+(dt===delay?peak:0)}
 })
}
test('single pass and strict center, gold and miss windows',()=>{
 for(let q=23;q<=40;q++){
  const target=q/50;
  for(let d of [-53,-44,-43,-16,-5,0,5,16,43,44,51]){
    const g=gauge(target*PASS+d,target);
    assert.equal(Math.abs(g.diffMs-d),0);
    let s=score(g.diffMs,impact(trace(),1000));
    assert.equal(s.count===108,Math.abs(d)<=5);
    if(Math.abs(d)>=44)assert.equal(s.count,10);
    assert.ok(s.count>0);
    assert.equal(s.grade,Math.abs(d)<=16?'perfect':'near')
  }
  for(const elapsed of [PASS,PASS+1,PASS*3,1e5]){
    assert.equal(gauge(elapsed,target).cursor,1);
    const a=new Attempt(target);a.pull(100);
    assert.equal(a.strike(elapsed+100+PULL),false);
    assert.equal(a.expire(elapsed+100+PULL).reason,'timeout');
    assert.equal(a.strike(100+PULL+target*PASS),false);
    assert.equal(a.expire(elapsed+100+PULL),null)
  }
 }
});
test('5000 shuffles keep all 108 unique titles, visible labels differ, no mutation or bias to a fixed first word',()=>{
 let initial=new Set();
 for(let i=0;i<5000;i++){
  const deck=shuffle(words);initial.add(deck[0].no);
  assert.equal(new Set(deck).size,108);assert.ok(Object.isFrozen(deck));
  assert.ok(deck.every((w,j)=>w.short!==deck[j-1]?.short));
 }
 assert.equal(initial.size,108);assert.equal(words[0].no,1)
});
test('clipboard contains precisely the remaining titles in play order, question on final line',()=>{
 const order=shuffle(words);
 for(let count=0;count<=108;count++){
  const result={count,diff:count?0:null,power:.5};
  const rows=resultText({result,order}).split('\n');
  assert.match(rows.at(-1),/どんな人物/);
  assert.deepEqual(rows.filter(s=>/^\d+\. /.test(s)).map(s=>s.split('. ')[1]),order.slice(count).map(w=>w.title));
  if(count===108)assert.match(rows.at(-1),/すべて消した/)
 }
});
test('timing only, slow rising movement and shaking are capped at ten',()=>{
 for(const data of [trace(0),trace(.61),trace(0).map(s=>({...s,z:Math.max(0,4-Math.abs(1040-s.t)*.048)})),trace(0).map(s=>({...s,z:5*Math.sin(s.t)}))]){
  const m=impact(data,1000);assert.equal(score(0,m).count,10)
 }
 assert.equal(score(0,null).invalid,true);
 assert.ok(score(0,impact(Array(120).fill(trace()[21]),1000)).invalid)
});
test('randomised target always moves and speed stays constant',()=>{
 let previous=0;
 for(let i=0;i<640;i++){
  const n=targetAfter(previous,()=>(i*149%997)/997);
  assert.ok(n>=.46&&n<=.800001&&Math.abs(n-previous)>.075);
  assert.ok(Math.abs(gauge(i+1,n).cursor-gauge(i,n).cursor-1/PASS)<1e-12); previous=n
 }
});
test('only one strike can affect the score, including pointer repeats during contact',()=>{
 let a=new Attempt(.5);
 assert.ok(!a.strike(0));assert.ok(a.pull(0));assert.ok(!a.pull(1));assert.ok(!a.strike(259));
 assert.ok(a.strike(795));
 for(let i=0;i<108;i++)assert.ok(!a.strike(861+i));
 assert.equal(a.contact(trace(5.5,795)).count,108);assert.equal(a.contact([]),null);assert.ok(!a.pull(3000));
});
test('no pressure or wall-clock fallback, malformed readings rejected, isolated tap accepted',()=>{
 assert.equal(sample({acceleration:{x:null,y:0,z:6}}),null);
 assert.equal(sample({pressure:1}),null);
 assert.equal(sample({acceleration:{x:0,y:0,z:Infinity},accelerationIncludingGravity:{x:0,y:5,z:7},timeStamp:14},20).type,'accelerationIncludingGravity');
 assert.ok(Math.abs(epochTime(performance.timeOrigin+4,10)-4)<.01);
 for(let dt of [8,16,20,33])for(let shift of [-dt,0,dt])for(let offset of [0,9.81,-9.81]){
   let m=impact(trace(5.5,1000,dt,offset,shift),1000);
   assert.equal(m.power,1);assert.equal(score(0,m).count,108);
 }
});
test('stream loss, early motion, sideways motion, shaking, sustained shove and extreme spikes',()=>{
 assert.ok(score(0,impact([],1000)).invalid);
 assert.ok(score(0,impact(trace().filter(p=>p.t<=1000),1000)).invalid);
 assert.equal(impact(trace(4,1000,16,0,-128),1000).power,0);
 for(const value of [
 trace(0).map((p,i)=>({...p,z:3*Math.sin(i)})),
 trace(0).map(p=>({...p,x:p.t===1000?7:0})),
 trace(0).map(p=>({...p,z:p.t>=1000?5:0})),
 trace(40)])assert.equal(impact(value,1000).reason,'motion');
 assert.equal(impact(trace(.2),1000).reason,'weak');
 assert.equal(score(0,impact(trace(.2),1000)).count,10)
});
test('timing and power are independently monotone, reach all ten stages and reject missing motion data',()=>{
 let levelsSeen=new Set(),prev=0;
 for(let i=0;i<=600;i++){
  const m=impact(trace(i/100),1000),s=score(0,m);
  assert.ok(s.count>=prev&&s.count<=108);
  levelsSeen.add(s.level);prev=s.count;
  assert.equal(s.count===108,i/100>=MAX_STRENGTH);
 }
 assert.equal(levelsSeen.size,8);assert.equal(levels.length,11);
 for(let d=1;d<=200;d++)assert.ok(timing(d)<=timing(d-1));
 let a=new Attempt(.5);a.pull(0);a.strike(795);const p=a.contact([]);
 assert.equal(p.invalid,true);assert.equal(p.count,undefined);
});
test('each name has a single show and shatter interval before the next name',()=>{
 for(let i=0;i<=108;i++){
  const plan=schedule(i);assert.equal(plan.beats.length,i);assert.ok(stageFor(i)<=10);
  for(let j=0;j<i;j++){
   const b=plan.beats[j];assert.equal(b.i,j);
   assert.ok(b.show<b.shatter&&b.shatter<b.end);assert.equal(b.show,plan.beats[j-1]?.end||0)
  }
 }
});
function runGrid(impact){
 const stats={};
 function check(label,accepted){
   const row=stats[label]??=[0,0];row[0]++;if(accepted)row[1]++
 }
 for(const step of [8,16,20,33])for(const bias of [-9.81,0,9.81])for(const sign of [-1,1]){
  function read(fn){
   const data=[];
   for(let t=-Math.floor(370/step)*step;t<=151;t+=step){
    let [x,z]=fn(t);data.push({t:t+1000,x,y:0,z:bias+sign*z,type:bias?'accelerationIncludingGravity':'acceleration'})
   }
   return impact(data,1000)
  }
  for(const offset of [-step,0,step])for(const recoil of [0,4,8])for(const lateral of [0,10]){
   const m=read(t=>{
    const d=t-offset;
    if(!d)return [1,6];
    if(d<0)return [.12*Math.sin(t),.1*Math.cos(t)];
    return [lateral*Math.exp(-(d-step)/60),-recoil*Math.exp(-(d-step)/95)]
   })
   check('tap',m.power===1)
  }
  for(const hz of [2,4,6,9,12])for(const a of [2,5,9])for(let phase=0;phase<12;phase++){
   const wave=t=>a*Math.sin(t*hz*.002*Math.PI+phase*Math.PI/6);
   check('shake',read(t=>[0,wave(t)]).power===0);
   check('shakeWithTap',read(t=>[wave(t),t===0?6:0]).power===0)
  }
  for(const length of [80,120,180,240])for(const start of [-60,-20,0]){
   check('swing',read(t=>[0,t<start||t>start+length?0:7*Math.sin(Math.PI*(t-start)/length)]).power===0)
  }
 }
 return stats
}
test('short strikes with one-handed recoil vs swings and sustained shakes',()=>{
 for(const [kind,[total,pass]] of Object.entries(runGrid(impact)))assert.equal(pass,total,kind)
})
test('recoil does not boost a soft strike; no score for a broken pre-contact stream',()=>{
 const pulse=trace(2).map(s=>({...s,x:s.t===1016?11:0}));
 assert.equal(impact(pulse,1000).power,impact(trace(2),1000).power);
 assert.equal(impact(pulse.filter(s=>s.t<940||s.t>=1000),1000).reason,'missing');
 const two=trace(6).map(s=>({...s,z:s.t===1016?5:s.t===1032?-7:s.z}));
 assert.equal(impact(two,1000).power,1);
 const repeated=trace(6).map(s=>({...s,z:s.t===1032?-6:s.t===1064?6:s.z}));
 assert.equal(impact(repeated,1000).reason,'motion')
})
