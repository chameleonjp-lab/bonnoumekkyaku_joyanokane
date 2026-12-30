import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TempleMusic,volumeFor} from '../dist/sfx/music.js';

function rig(){
 const sources=[];
 const owner={enabled:true,bus:{},fade(v){v.src.stop()},ctx:{
  state:'running',currentTime:0,
  createGain(){return {connect(){},disconnect(){},gain:{
   value:0,cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(v){this.value=v}
  }}},
  createBufferSource(){return {connect(){},disconnect(){},start(t,o){this.offset=o;sources.push(this)},stop(){this.stopped=true}}}
 }};
 const music=new TempleMusic(owner);
 music.buffer={duration:26.5};
 const alive=()=>sources.filter(s=>!s.stopped);
 return {music,sources,owner,alive}
}
test('a single music loop ducks for the bell and the finale, and survives a rapid replay',()=>{
 const {music,sources,alive}=rig();
 for(let n=0;n<50;n++)for(const p of ['home','ready','aim','swing','fx','result']){
  music.set(p,true);music.sync();assert.equal(alive().length,1);
  assert.equal(music.gain.gain.value,volumeFor(p))
 }
 assert.equal(sources.length,1);assert.ok(sources[0].loop);
 assert.ok(volumeFor('fx')<volumeFor('swing')&&volumeFor('swing')<volumeFor('ready'));
 music.set('result',false);assert.equal(alive().length,0);
 const mp3=readFileSync(new URL('../dist/sfx/temple.mp3',import.meta.url));
 assert.ok(mp3.length>200000&&mp3.length<360000)
});
test('music resumes from its own playhead and respects both mute controls',()=>{
 const {music,alive,owner}=rig();
 music.set('ready',true);owner.ctx.currentTime=30;
 owner.ctx.state='interrupted';music.sync();
 assert.equal(alive().length,0);
 owner.ctx.state='running';music.sync();
 assert.equal(alive()[0].offset,3.5);
 owner.enabled=false;music.sync();assert.equal(alive().length,0);
 owner.enabled=true;music.set('home',false);music.sync();assert.equal(alive().length,0);
 music.set('home',true);owner.ctx={...owner.ctx};music.sync();assert.equal(alive().length,1);
 music.stop();music.stop();assert.ok(!music.active);assert.equal(alive().length,0)
});
test('a slow audio download cannot undo mute or start duplicate voices',async()=>{
 const {music,alive}=rig();let done,requests=0;
 music.buffer=null;
 music.load=()=>{requests++;return new Promise(ok=>done=ok)};
 music.set('home',true);music.sync();music.set('result',false);
 music.buffer={duration:26.5};done();await music.loading;
 assert.equal(requests,1);assert.equal(alive().length,0);
 music.set('home',true);assert.equal(alive().length,1)
})
