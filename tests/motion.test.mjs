import test from 'node:test';
import assert from 'node:assert/strict';
import {MotionSession,REQUEST_LIMIT,STREAM_LIMIT} from '../dist/game/motion.js';
import {Attempt,PASS,PULL} from '../dist/game/core.js';

// Keep the entire pre-tap window strictly after time origin on fast test runners.
test.beforeEach(t=>{t.mock.method(performance,'now',()=>2000)});
function setup(){
 const waiting=new Map(),listeners=new Set(),events=[];
 const timers={
  setTimeout(callback,delay){waiting.set(callback,delay);return callback},
  clearTimeout(id){waiting.delete(id)}
 };
 const host={
  calls:0, answer:()=>Promise.resolve('granted'),
  DeviceMotionEvent:{requestPermission(){host.calls++;return host.answer()}},
  addEventListener(name,fn){assert.equal(name,'devicemotion');listeners.add(fn)},
  removeEventListener(name,fn){assert.equal(name,'devicemotion');listeners.delete(fn)}
 };
 const session=new MotionSession(host,timers);
 const start=()=>session.start(()=>events.push('ready'),reason=>events.push(reason));
 const emit=e=>{for(const fn of listeners)fn(e)};
 const fire=delay=>{
  assert.deepEqual([...waiting.values()],[delay]);
  const [fn]=waiting.keys();waiting.delete(fn);fn()
 };
 return {session,host,events,start,fire,emit,listeners,waiting}
}
function sample(timeStamp,z=0){
 return {timeStamp,acceleration:{x:0,y:0,z}}
}
function stream(emit){
 const t=performance.now()-80;
 for(let i=0;i<5;i++)emit(sample(t+i*16))
}
test('retry dispatches the new permission request inside the tap and requires a real stream',async()=>{
 const {host,session,start,events,emit,waiting,listeners}=setup();
 host.answer=()=>Promise.resolve('denied');
 start();assert.equal(host.calls,1);await Promise.resolve();
 assert.deepEqual(events,['denied']);assert.equal(listeners.size,0);
 host.answer=()=>'granted';
 start();assert.equal(host.calls,2);await Promise.resolve();
 assert.deepEqual(events,['denied']);
 stream(emit);assert.deepEqual(events,['denied','ready']);
 assert.equal(waiting.size,0);assert.equal(listeners.size,1);
 session.stop();assert.equal(listeners.size,0);
 assert.equal(session.samples.length,0)
});
test('synchronous error, rejected permission, missing API, blocked listener and implicit permission',async()=>{
 const {host,start,events,emit,listeners,waiting}=setup();
 host.answer=()=>{throw new Error('denied')};start();await Promise.resolve();
 host.answer=()=>Promise.reject(Error('blocked'));start();await Promise.resolve();
 delete host.DeviceMotionEvent;start();await Promise.resolve();
 host.DeviceMotionEvent={};
 const normal=host.addEventListener;
 host.addEventListener=()=>{throw Error('blocked')};start();await Promise.resolve();
 host.addEventListener=normal;start();await Promise.resolve();
 stream(emit);
 assert.deepEqual(events,['denied','denied','unsupported','unsupported','ready']);
 assert.equal(host.calls,2);assert.equal(listeners.size,1);assert.equal(waiting.size,0)
});
test('a stalled native sheet cannot strand the page or interfere with a later attempt',async()=>{
 for(const outcome of ['denied','granted']){
  const {host,start,fire,events,emit,listeners,waiting}=setup();
  let resolve;
  host.answer=()=>new Promise(done=>resolve=done);
  start();fire(REQUEST_LIMIT);assert.deepEqual(events,['waiting']);
  host.answer=()=>Promise.resolve('granted');
  start();await Promise.resolve();resolve(outcome);await Promise.resolve();
  stream(emit);
  assert.deepEqual(events,['waiting','ready']);assert.equal(listeners.size,1);
  assert.equal(waiting.size,0)
 }
});
test('no data or invalid, repeated, reversed and discontinuous data cannot unlock a round',async()=>{
 const {session,start,fire,events,emit,listeners}=setup();
 start();await Promise.resolve();const [old]=listeners;
 const t=performance.now()-400;
 for(const i of [0,0,-2,0,8,16,24,260])emit(sample(t+i));
 for(const z of [null,undefined,NaN,Infinity])emit({timeStamp:t+290,acceleration:{x:0,y:0,z}});
 assert.equal(events.length,0);
 fire(STREAM_LIMIT);assert.equal(listeners.size,0);
 start();await Promise.resolve();stream(old);assert.deepEqual(session.samples,[]);
 stream(e=>emit({timeStamp:e.timeStamp,accelerationIncludingGravity:{x:0,y:0,z:9.8}}));
 assert.deepEqual(events,['no-data','ready'])
});
test('return from a permission sheet or background restarts only the fresh stream',async()=>{
 const {session,start,waiting,events,emit,listeners}=setup();
 start();session.visibility(true);await Promise.resolve();
 assert.equal(waiting.size,0);assert.equal(listeners.size,0);
 session.visibility(false);session.visibility(false);
 emit(sample(performance.now()-150));assert.equal(session.samples.length,1);
 const [stale]=listeners;session.visibility(true);
 assert.equal(listeners.size,0);assert.equal(waiting.size,0);
 session.visibility(false);stream(stale);assert.equal(events.length,0);
 assert.equal(listeners.size,1);stream(emit);
 assert.deepEqual(events,['ready']);assert.equal(waiting.size,0)
});
test('repeated retries, cancellations and delayed responses leave no duplicate handler or timer',async()=>{
 const {session,host,start,fire,listeners,waiting,events,emit}=setup();
 for(let i=0;i<30;i++){
  start();await Promise.resolve();
  assert.equal(listeners.size,1);
  if(i%3===0)fire(STREAM_LIMIT);
  else if(i%3===1)session.stop()
 }
 start();await Promise.resolve();stream(emit);session.stop();
 assert.equal(events.filter(e=>e==='ready').length,1);
 assert.equal(events.filter(e=>e==='no-data').length,10);
 assert.equal(host.calls,31);assert.equal(waiting.size,0);assert.equal(listeners.size,0)
});
test('real scoring after retry accepts only complete captures for ordinary and full strikes',async()=>{
 for(const [z,count] of [[4,67],[5.5,108]]){
  const {session,start,events,emit,fire}=setup();
  start();await Promise.resolve();fire(STREAM_LIMIT);
  start();await Promise.resolve();
  const tap=performance.now()-190;
  for(let j=-23;j<=9;j++)emit(sample(tap+j*16,j===0?z:0));
  assert.deepEqual(events,['no-data','ready']);
  const attempt=new Attempt(.64);
  assert.ok(attempt.pull(tap-PULL-PASS*.64));assert.ok(attempt.strike(tap));
  assert.equal(attempt.contact(session.samples).count,count);
  assert.equal(attempt.contact(session.samples),null);
  session.stop()
 }
});
