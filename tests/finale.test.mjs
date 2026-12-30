import {test} from 'node:test'
import assert from 'node:assert/strict'
import {finaleFor,Finale,SEALS} from '../dist/game/finale.js'
import {score,resultText,resultWords,shuffle,strengthLabel,stageFor} from '../dist/game/core.js'
import words from '../dist/data/words.js'

test('108 is reserved for a perfect hit. An off-target but valid blow can still score',()=>{
 let total=0;
 const run=(d,p)=>score(d,{power:p,reason:p?'ok':'weak'});
 for(let p=0;p<=100;p++){
   let last=Infinity;
   for(let i=0;i<1250;i++){
     const d=i*.1,hit=run(d,p/100);
     assert.equal(hit.count,run(-d,p/100).count);
     assert.equal(hit.count===108,p===100&&d<=5);
     assert.ok(hit.count<=last);last=hit.count;
     if(p>0)assert.ok(hit.count>=run(d,(p-1)/100).count);
     if(d>=44)assert.equal(hit.count,p?Math.max(1,Math.floor(p/10)):0);
     assert.equal(hit.level,stageFor(hit.count));total++
   }
 }
 assert.equal(total,126250);
 assert.equal(run(5.000001,1).count,107);
 assert.equal(run(0,.99999999999999).count,107);
 assert.equal(strengthLabel(run(0,.999)),'99 / 100');
 assert.equal(score(0,null,true).count,10);
 assert.ok(score(1,{reason:'missing'}).invalid);
 assert.equal(score(0,{reason:'motion',power:0}).count,10);
 assert.equal(score(44,{reason:'motion',power:0}).count,0);
 assert.equal(score(101,null,true).count,0)
});
test('27 strictly increasing fanfare lengths, four scores per tier, 0 is separate',()=>{
 let last=0;
 for(let i=1;i<=108;i+=4){
  const f=finaleFor(i);
  assert.equal(f.tier,(i+3)/4);
  for(let j=1;j<4;j++)assert.deepEqual(finaleFor(i+j),f);
  assert.ok(f.duration>last);
  assert.equal(f.duration,Math.max(...f.music.map(v=>v.delay+v.length)));
  if(i>1){
   assert.ok(f.glow>finaleFor(i-1).glow);
   assert.ok(f.sparks>finaleFor(i-1).sparks)
  }
  last=f.duration
 }
 assert.equal(finaleFor(0).music.length,0);
 assert.deepEqual(SEALS,[[.226,.285],[.774,.285],[.226,.63],[.774,.63]]);
});
test('normal or dropped frames show the seals once each, with four drums. Zero plays only the orin',()=>{
 for(let n=0;n<=108;n++)for(const gap of [8,33,254,710]){
  let names=[],align=[],root={style:{setProperty(){}},querySelectorAll:()=>Array.from({length:4},(_,i)=>({set hidden(v){if(!v)align.push(i)}})),querySelector:()=>({})};
  const f=new Finale({scatter(){},w:390,h:844,shocks:[]},{cue:(...args)=>names.push(args[0])},root);
  let t=0;for(;t<1e4&&!f.paint(t,n);t+=gap){}
  assert.ok(t<1e4);
  assert.deepEqual(align,n?[0,1,2,3]:[]);
  assert.deepEqual(names,n?[...Array(4).fill('taiko'),...finaleFor(n).music.map(m=>m.name)]:['orin']);
  f.clear();assert.equal(root.hidden,true)
 }
});
test('results separate the two lists and AI questions, score-only copy has neither',()=>{
 const order=shuffle(words);
 for(let count=0;count<=108;count++){
   const run={order,result:{power:1,diff:0,count}};
   const one=resultWords(run,'gone'),two=resultWords(run,'left');
   assert.deepEqual([...one,...two],order);
   assert.equal(one.length,count);
   for(let [name,items] of [['left',two],['gone',one]]){
     const text=resultText(run,name),lines=text.split('\n');
     assert.deepEqual(lines.filter(l=>/^\d+\. /.test(l)).map(l=>l.split('. ')[1]),items.map(w=>w.title));
     assert.match(lines.at(-1),name==='left'?/どんな人物/:count?/消えたら、どんな人/:/一つ手放せたら/)
   }
   const summary=resultText(run,'score');
   assert.equal(summary.split('\n').length,3);assert.ok(summary.includes('滅却 '+count+' / 108'));
   assert.doesNotMatch(summary,/解説/)
 }
})
