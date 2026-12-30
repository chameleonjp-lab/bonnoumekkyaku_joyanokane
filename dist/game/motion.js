import {sample} from './core.js?v=7';

export const REQUEST_LIMIT=15000;
export const STREAM_LIMIT=4000;

// A new session gets its own listener, sample list and deadline. A native
// permission sheet can temporarily hide the page without cancelling consent.
export class MotionSession {
 constructor(host,timers=globalThis){
  this.host=host;this.timers=timers;this.session=null;this.hidden=false;
 }
 get samples(){return this.session?.samples??[]}
 detach(session){
  this.timers.clearTimeout(session.timer);
  if(session.listener)this.host.removeEventListener('devicemotion',session.listener);
  session.listener=null;session.samples=[];
 }
 stop(){
  const session=this.session;this.session=null;
  if(session)this.detach(session)
 }
 fail(session,reason){
  if(this.session!==session)return;
  this.stop();session.failure(reason)
 }
 start(ready,failure){
  this.stop();
  const session=this.session={stage:'asking',samples:[],ready,failure};
  session.timer=this.timers.setTimeout(()=>this.fail(session,'waiting'),REQUEST_LIMIT);
  let answer;
  try{
   const D=this.host.DeviceMotionEvent;
   // Call within the click itself, before any async work or audio startup.
   answer=!D?'unsupported':typeof D.requestPermission==='function'?D.requestPermission():'granted'
  }catch{answer='denied'}
  Promise.resolve(answer).then(state=>{
   if(this.session!==session)return;
   if(state!=='granted'){this.fail(session,state==='denied'?'denied':'unsupported');return}
   this.timers.clearTimeout(session.timer);
   session.stage='waiting';
   if(!this.hidden)this.listen(session)
  },()=>this.fail(session,'denied'))
 }
 listen(session){
  if(session.listener||this.session!==session)return;
  const receive=e=>{
   if(session.listener!==receive||this.session!==session||this.hidden)return;
   const s=sample(e);if(!s)return;
   let data=session.samples;
   const last=data.at(-1);
   if(last&&s.t<=last.t)return;
   if(session.stage==='waiting'&&last&&(s.type!==last.type||s.t-last.t>130))data=session.samples=[];
   data.push(s);
   while(data.length>180||data[0].t<s.t-780)data.shift();
   if(session.stage==='waiting'&&data.length>=5&&s.t-data[0].t>=32){
    session.stage='live';this.timers.clearTimeout(session.timer);session.ready()
   }
  };
  session.listener=receive;
  session.timer=this.timers.setTimeout(()=>this.fail(session,'no-data'),STREAM_LIMIT);
  try{this.host.addEventListener('devicemotion',receive,{passive:true})}
  catch{this.fail(session,'unsupported')}
 }
 visibility(hidden){
  this.hidden=hidden;
  const session=this.session;
  if(!session||session.stage!=='waiting')return;
  if(hidden)this.detach(session);else this.listen(session)
 }
}
