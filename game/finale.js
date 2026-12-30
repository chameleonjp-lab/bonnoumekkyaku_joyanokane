// The four seals arrive at different corners. A new musical and visual
// intensity every four words, independent of the ten shattering levels.
export const SEALS=[[.226,.285],[.774,.285],[.226,.63],[.774,.63]];
export const INTERVAL=222;
export function finaleFor(count){
 const tier=Math.ceil(count/4);
 if(!tier)return {tier:0,music:[],duration:1950,glow:0,sparks:0};
 const step=(tier-1)%9,glow=(tier-1)/26;
 const music=[];
 let duration;
 if(tier<=9){
   duration=1250+step*76;
   music.push({name:'koto',delay:0,length:duration,gain:.43+glow*.17})
 }else if(tier<=18){
   duration=1920+step*85;
   music.push({name:'matsuri',delay:0,length:duration,gain:.4+glow*.19})
 }else{
   const delay=790+step*39;
   duration=2850+step*123;
   music.push({name:'koto',delay:0,length:delay*1.65,gain:.51},
     {name:'matsuri',delay,length:duration-delay,gain:.46+glow*.17},
     {name:'taiko',delay:delay+(duration-delay)*.61,length:640,gain:.26+glow*.19})
 }
 return {tier,glow,music,duration,sparks:14+tier*3}
}
export class Finale {
 constructor(canvasFX,audio,container){
  this.fx=canvasFX;this.audio=audio;this.root=container;
  this.seals=Array.from(container.querySelectorAll('b'));
  this.clear()
 }
 clear(){
  this.root.hidden=true;
  this.seals.forEach(b=>b.hidden=true);
  this.root.querySelector('span').hidden=true;
  this.start=null;this.next=0;this.musicAt=null;this.last=-Infinity
 }
 // The timeline cannot skip a seal on a slow screen. Music starts only once.
 paint(time,count){
  if(this.start==null){
   this.start=time;this.plan=finaleFor(count);
   this.root.hidden=false;
   const strength=this.plan.glow,style=this.root.style;
   style.setProperty('--halo',(3+strength*10)+'cqw');
   style.setProperty('--intensity',String(.32+.67*strength));
   style.setProperty('--size',(27+5*strength)+'cqw');
   if(!count){
     this.root.querySelector('span').hidden=false;
     this.audio.cue('orin',.67);
   }
  }
  if(!count)return time-this.start>=this.plan.duration;
  const {glow,sparks,duration,music}=this.plan;
  if(this.next<4&&time-this.start>=this.next*INTERVAL&&time-this.last>=140){
   const i=this.next++,stamp=this.seals[i];
   stamp.hidden=false;this.last=time;
   this.audio.cue('taiko',.41+glow*.17+i*.05,[550,495,510,650][i]);
   const [u,v]=SEALS[i],f=this.fx;
   if(!f.reduce){
    const x=f.w*u,y=f.h*v;
    f.scatter(time,x,y,sparks,2+glow*6);f.scatter(time,x,y,Math.ceil(sparks/5),2,true);
    f.shocks.push({t:time,x,y,l:0,fin:false})
   }
  }
  if(this.next===4&&this.musicAt==null&&time-this.last>=145){
   this.musicAt=time;
   for(const part of music)this.audio.cue(part.name,part.gain,part.length,part.delay)
  }
  return this.musicAt!=null&&time-this.musicAt>=duration
 }
}
