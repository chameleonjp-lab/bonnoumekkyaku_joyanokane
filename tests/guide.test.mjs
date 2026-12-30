import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PASS,targetAfter,Attempt,gauge,score} from '../dist/game/core.js';
import {languages,loadLocale} from '../dist/game/language.js';

test('the red mark and the gold band share one coordinate for every possible target',()=>{
 const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
 const js=readFileSync(new URL('../dist/game/game.js',import.meta.url),'utf8');
 assert.match(js,/setProperty\('--target',attempt\.target\*100/);
 assert.match(css,/#zone,\.guide-zone\)\{left:var\(--target,/);
 assert.match(css,/#rail,\.guide-rail\)::after\{[^}]*left:var\(--target,[^}]*background:#eb0d19/);
 assert.doesNotMatch(css,/guide-zone\) span:before/);
 const targets=new Set();
 for(let i=0;i<18;i++){
  const target=targetAfter(0,()=>(i+.5)/18);
  targets.add(target);
  const a=new Attempt(target,false,[]);
  a.pull(1234);
  assert.ok(a.strike(a.start+PASS*target));
  assert.equal(Math.abs(a.lock.diffMs),0);
  for(const delta of [-5.001,-5,0,5,5.001]){
   const {diffMs}=gauge(target*PASS+delta,target);
   const r=score(diffMs,{power:1,reason:'ok'});
   assert.equal(r.count===108,Math.abs(delta)<=5)
  }
 }
 assert.equal(targets.size,18)
});
test('bell carries only the current input prompt before impact in every language',async()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const controls=html.slice(html.indexOf('<button id="play"'),html.indexOf('<section id="chain"'));
 assert.match(controls,/id="aimText".*id="prompt"/);
 assert.equal(controls.match(/id="prompt"/g).length,1);
 assert.doesNotMatch(controls,/id="(?:bonnoTag|bonno|meaning)"/);
 for(const code of Object.keys(languages)){
  const {ui}=await loadLocale(code);
  assert.ok(ui.pull&&ui.strike&&ui.pull!==ui.strike);
  for(const k of ['goal','aim','howPull','howStrike','perfectRule','moreRules','soundHelp'])assert.ok(ui[k]?.trim(),code+' '+k);
  for(const num of ['108','100','5'])assert.ok(ui.perfectRule.includes(num));
  assert.ok(ui.soundHelp.includes('♪'))
 }
})
