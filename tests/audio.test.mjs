import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { BellAudio } from '../dist/sfx/audio.js';
let retry=true, requests=0, started=0, stopped=0;
globalThis.fetch=async (url,opts)=> { requests++; if (String(url).endsWith('perfect.wav') && retry) {retry=false; throw new Error('offline');}
 return {ok:true, arrayBuffer:async()=>{const b=await fs.readFile(url);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}}; };
globalThis.document = {hidden:false};
const a = new BellAudio();
assert.equal(await a.unlock(),false);
class TestAudio{
 state='suspended'; currentTime=0; sampleRate=48000;
 createBufferSource() { const ctx=this;
  return {context:ctx,connect(){},disconnect(){},start(){if(this.buffer?.length>1)started++;},stop(t){stopped++;this.ends=t;}};}
 createGain(){ return {gain:{value:1,cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}}; }
 decodeAudioData(b){const d=new DataView(b);assert.equal(d.getUint32(0),0x52494646);assert.equal(d.getUint32(8),0x57415645);const samples=Float32Array.from(new Int16Array(b,44),v=>v/32768);
 return Promise.resolve({sampleRate:24000,length:samples.length,getChannelData:()=>samples})}
 createBuffer(n,len,sr){let samples=new Float32Array(len);return {length:len,getChannelData:()=>samples}}
 resume(){this.state='running';return Promise.resolve()}
 close() {this.state='closed';return Promise.resolve()}
}
globalThis.AudioContext=TestAudio;
assert.equal(await a.unlock(),false);
assert.equal(a.buffers.size,0);
assert.deepEqual(await Promise.all([a.unlock(),a.unlock(),a.unlock()]),[true,true,true]);
assert.equal(requests,2);
assert.equal(a.buffers.size,1);
assert.ok(a.hit('perfect',1,1));
assert.ok(!a.hit('perfect',1,1));assert.ok(!a.hit('unknown',2));
const data=a.sustain.getChannelData(0);
assert.ok(Math.abs(data.at(-1)-data[Math.round(.72*24000)])<.05);
assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<.99));
assert.equal(a.voices.length,1);
for(let i=1;i<=108;i++){
 a.ctx.currentTime+=.083;
 assert.ok(a.resonate(Math.ceil(i/11),i===108));
 assert.equal(a.voices.length,1);
}
assert.equal(started,1);
assert.equal(a.resonate(10),false);
assert.ok(a.voices[0].src.ends>=a.ctx.currentTime+3.9);
a.hush();assert.equal(a.voices.length,0);
a.ctx.state='interrupted';a.ctx.onstatechange();
assert.ok(!a.hit('miss',3));assert.ok(await a.unlock());
assert.ok(a.hit('miss',4));
document.hidden=true;assert.ok(!a.hit('perfect',5));assert.ok(!a.resonate(10));
document.hidden=false;await a.setEnabled(false);assert.ok(!a.hit('near',6));assert.ok(!await a.unlock());
await a.setEnabled(true);assert.ok(a.hit('near',7));assert.equal(requests,2);
a.ctx.state='closed';a.ctx.onstatechange();assert.ok(await a.unlock());assert.ok(a.hit('perfect',8));
a.dispose();assert.equal(a.voices.length,0);
console.log({requests,started,stopped,liveVoices:a.voices.length,ok:true});
