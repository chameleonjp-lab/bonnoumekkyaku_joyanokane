// One looping source, independent of the short-lived bell and drum voices.
export const volumeFor = phase => ({
 home:.57, permission:.45, ready:.49, aim:.29, swing:.10, fx:.065,
 result:.41, probe:.18
})[phase] ?? 0;
export class TempleMusic {
 constructor(owner) {
  this.owner=owner; this.level=0; this.buffer=null; this.source=null;
  this.loading=null; this.offset=0; this.active=false;
 }
 set(phase,on){
  this.level=on?volumeFor(phase):0;
  this.sync();
 }
 sync(){
  const {ctx,bus,enabled}=this.owner;
  if(!this.level||!enabled||!ctx||ctx.state!=='running'||globalThis.document?.hidden){
   this.stop();return
  }
  if(this.source&&this.context!==ctx)this.stop();
  if(!this.buffer){
   if(this.loading||Date.now()<(this.retryAt||0))return;
   this.loading=this.load(ctx).finally(()=>{
    this.loading=null;
    if(this.buffer)this.sync()
   });
   return
  }
  try {
   const now=ctx.currentTime;
   if(!this.source){
    const src=ctx.createBufferSource(),gain=ctx.createGain();
    src.buffer=this.buffer;src.loop=true;src.connect(gain);gain.connect(bus);
    gain.gain.value=0;
    src.onended=()=>{src.disconnect();gain.disconnect()};
    src.start(now,this.offset%this.buffer.duration);
    this.context=ctx;this.source=src;this.gain=gain;this.started=now;
    this.active=true;this.owner.musicChanged?.();
   }
   const p=this.gain.gain;
   if(this.target===this.level)return;
   const from=p.value;
   p.cancelScheduledValues(now);p.setValueAtTime(from,now);
   p.linearRampToValueAtTime(this.level,now+(from>this.level ? .12 : 1.25));
   this.target=this.level;
  }catch{this.stop()}
 }
 async load(ctx){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
  try{
   const r=await fetch(new URL('./temple.mp3',import.meta.url),{cache:'force-cache',signal:ctrl.signal});
   if(!r.ok)throw Error('music');
   const b=await ctx.decodeAudioData(await r.arrayBuffer());
   if(b.duration>1)this.buffer=b;
  }catch{this.retryAt=Date.now()+5000}
  finally{clearTimeout(timer)}
 }
 stop(){
  if(!this.source)return;
  const src=this.source,ctx=this.context,now=ctx.currentTime;
  this.offset=(this.offset+Math.max(0,now-this.started))%this.buffer.duration;
  this.source=null;this.target=null;this.active=false;
  try{
   if(ctx.state==='running')this.owner.fade({src,gain:this.gain},.026);
   else{src.stop();src.disconnect();this.gain.disconnect()}
  }catch{src.disconnect();this.gain.disconnect()}
  this.context=this.gain=null;
  this.owner.musicChanged?.()
 }
}
