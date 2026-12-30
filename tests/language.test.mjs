import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {languages,chooseLocale,loadLocale,pageTitle} from '../dist/game/language.js';
import {strengthLabel,timingLabel,resultText,shuffle} from '../dist/game/core.js';
import {publicURL,hashtag,postFor,restoreRun,snapshot} from '../dist/game/share.js';
const packs=await Promise.all(Object.keys(languages).map(loadLocale));
const {ui:ja}=packs[0];
test('15 languages, matching labels, distinct meanings and correctly localized empty lists',()=>{
 assert.equal(packs.length,15);
 for(const {ui,words,code} of packs){
  assert.deepEqual(Object.keys(ui).sort(),Object.keys(ja).sort());
  for(const [k,v] of Object.entries(ui)){
   assert.ok(v.trim()&&!/[\r\n\uFFFD]/.test(v),code+' '+k);
   assert.deepEqual(v.match(/\{\w+\}/g),ja[k].match(/\{\w+\}/g))
  }
  for(const f of ['label','meaning'])assert.equal(new Set(words.map(w=>w[f])).size,108,code+' '+f);
  assert.equal(new Set(words.map(w=>w.name)).size,21);
  assert.equal(new Set(words.map(w=>w.category)).size,16);
  for(const w of words){
   assert.ok(w.name&&w.category&&w.meaning?.length>5);
   if(code!=='ja')assert.notEqual(w.meaning,w.desc)
  }
  for(const count of [0,1,59,107,108]){
   const run={order:words,result:{count,diff:-103,power:.53}};
   for(const side of ['left','gone']){
    const list=side==='left'?words.slice(count):words.slice(0,count);
    const text=resultText(run,side,ui).split('\n');
    assert.deepEqual(text.filter(l=>/^\d+\. /.test(l)),list.map((w,i)=>i+1+'. '+w.label));
    assert.equal(text.at(-1),side==='left'?(count===108?ui.askAll:ui.askLeft):(count?ui.askGone:ui.askNone));
    assert.ok(!text.join('').includes('undefined'))
   }
  }
  assert.equal(strengthLabel({power:null},ui),ui.off);
  assert.equal(timingLabel(0,ui),ui.exact);
  assert.equal(timingLabel(null,ui),ui.timeout);
  assert.equal(timingLabel(-103,ui),ui.early.replace('{n}',103))
 }
});
test('language preferences, aliases and fallback',()=>{
 for(const lang of Object.keys(languages))assert.equal(chooseLocale([lang]),lang);
 for(const [id,language] of [['zh-TW','zh-Hant'],['zh-hk','zh-Hant'],['zh-cn','zh-Hans'],['pt_PT','pt-BR'],['ja-JP','ja'],['ko-KR','ko'],['en-US','en']]){
   assert.equal(chooseLocale(['unsupported',id]),language)
 }
 assert.equal(chooseLocale([null,'xx']),'ja')
});
test('X copy has the exact count, one hashtag and one playable URL at each score in every language',()=>{
 let max=0,cases=0,longest='';
 for(const {ui,code} of packs){
  for(const key of ['shareWord','shareTry','shareZero','shareAll','practice','practiceBtn','practiceAgain','training'])assert.equal(ui[key],undefined);
  for(let count=0;count<=108;count++){
   const {href,post}=postFor({result:{count,power:.53,diff:-103}},ui);
   const x=new URL(href),text=x.searchParams.get('text'),phrase=text.split('\n')[0];
   assert.equal(x.origin+x.pathname,'https://x.com/intent/tweet');
   assert.deepEqual([...x.searchParams.keys()],['text','url']);
   assert.equal(x.searchParams.get('url'),publicURL);
   assert.equal(post,text+'\n'+publicURL);
   assert.ok(post.length<140&&post.length>publicURL.length);
   assert.deepEqual(text.split('\n'),[phrase,hashtag]);
   assert.equal(text.split('#').length,2);
   assert.deepEqual(phrase.match(/\d+/g),[String(count)]);
   if(code==='ja')assert.equal(phrase,'除夜の鐘で煩悩を'+count+'個消した！');
   assert.doesNotMatch(text,/\{word\}|\{n\}|undefined|無明/);
   if(max<post.length){max=post.length;longest=code}
   cases++
  }
 }
 assert.equal(cases,1635);
 console.log({cases,max,longest})
});
test('Back from X restores an identical order and score without recording a second result',()=>{
 for(const {words} of packs){
  const run={order:shuffle(words),result:{count:5,diff:-103,power:.53,reason:'ok',level:2,accuracy:0}};
  const state=JSON.parse(JSON.stringify(snapshot(run)));
  assert.deepEqual(restoreRun(state,words),run);
  assert.equal(restoreRun({...state,order:[]},words),null);
  assert.equal(restoreRun({...state,order:Array(108).fill(1)},words),null);
  assert.equal(restoreRun(null,words),null);
  assert.equal(restoreRun({...state,result:{...state.result,practice:true}},words),null);
  assert.equal(restoreRun({...state,result:{...state.result,count:108}},words),null);
  assert.equal(snapshot({...run,result:{...run.result,practice:true}}),null)
 }
});
test('public preview is a 2:1 JPEG only referenced by the two card metadata tags',()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const title='煩悩滅却の一打　除夜の鐘';
 assert.equal(pageTitle('ja',ja),title);
 assert.equal(readFileSync(new URL('../README.md',import.meta.url),'utf8').trim(),'# '+title);
 assert.ok(html.includes('<title>'+title+'</title>'));
 assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
 for(const prop of ['og:image','twitter:image']){
   assert.ok(html.includes(prop+'" content="'+publicURL+'share/joya-bell.jpg"'))
 }
 assert.ok(html.includes('property="og:url" content="'+publicURL+'"'));
 assert.doesNotMatch(html.slice(html.indexOf('<body>')),/joya-bell\.jpg|スコアをコピー/);
 const img=readFileSync(new URL('../dist/share/joya-bell.jpg',import.meta.url));
 const frame=img.indexOf(Buffer.from([255,192]));
 assert.ok(frame>0&&img.length<500000);
 assert.equal(img.readUInt16BE(frame+5),600);assert.equal(img.readUInt16BE(frame+7),1200)
})
