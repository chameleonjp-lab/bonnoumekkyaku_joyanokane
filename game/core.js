// The clock is independent of render cadence. Sensor values are m/s², never pressure.
export const PASS=640,PULL=475,CONTACT=195,DRAW=915,GOAL=108,MAX_STRENGTH=5.4;
export const stages=[1,5,10,18,27,39,52,68,84,100];
export const stageFor=n=>stages.reduce((j,t)=>j+(n>=t),0);
const sat=x=>Math.min(1,Math.max(0,x));
export function targetAfter(last=0,random=Math.random){
 const candidates=Array.from({length:18},(_,i)=>.46+.02*i).filter(x=>Math.abs(x-last)>.075);
 return candidates[Math.floor(random()*candidates.length)]
}
export function gauge(ms,target){
 const cursor=sat(ms/PASS);
 return {cursor,diffMs:Math.round((ms-target*PASS)*1e6)/1e6,expired:ms>=PASS}
}
export function epochTime(ts,now=performance.now()){
 if(!Number.isFinite(ts)||ts<=0)return now;
 if(ts>1e11)ts-=performance.timeOrigin;
 return ts>now+50||ts<now-1000?now:Math.min(now,ts)
}
export function sample(e,now=performance.now()){
 for(const key of ['acceleration','accelerationIncludingGravity']){
   const a=e[key];
   if(a&&[a.x,a.y,a.z].every(Number.isFinite))return {t:epochTime(e.timeStamp,now),x:a.x,y:a.y,z:a.z,type:key};
 }
 return null
}
const median=vals=>{const sorted=vals.slice().sort((a,b)=>a-b);return sorted[Math.floor(sorted.length/2)]};
export function impact(samples,tap){
 let feed=[],last=-Infinity;
 for(const s of samples){
  if(![s.x,s.y,s.z,s.t].every(Number.isFinite)||s.t<=last||s.t<tap-372||s.t>tap+151)continue;
  last=s.t;feed.push(s)
 }
 const invalid=reason=>({reason,value:0,power:0});
 if(!feed.length)return invalid('missing');
 let source=feed.at(-1).type;feed=feed.filter(s=>s.type===source);
 const base=feed.filter(s=>s.t<=tap-54),tapArea=feed.filter(s=>s.t>=tap-36&&s.t<=tap+90);
 if(base.length<4||tapArea.length<2||!feed.some(s=>s.t>=tap+30)||!tapArea.some(s=>Math.abs(s.t-tap)<45))return invalid('missing');
 const x=median(base.map(s=>s.x)),y=median(base.map(s=>s.y)),z=median(base.map(s=>s.z));
 const mag=s=>Math.hypot(s.x-x,s.y-y,s.z-z);
 const normal=s=>Math.abs(s.z-z);
 const noise=median(base.map(mag));
 const peak=tapArea.reduce((a,b)=>mag(a)>mag(b)?a:b);
 const m=mag(peak),n=normal(peak);
 const spread=feed.filter(s=>s.t>tap+90);
 const held=spread.length>0&&spread.every(s=>mag(s)>Math.max(1.35,m*.58));
 if(!spread.length||tap-base.at(-1).t>123||!feed.some(s=>s.t<tap&&s.t>=tap-55))return invalid('missing');
 if(noise>.78||base.filter(s=>mag(s)>1.68).length>2||held||m>30||(m>1.2&&n/m<.56))return invalid('motion');
 // A local, short pulse along the normal of the screen, relative to the hand's motion.
 const value=Math.max(0,(n*.86+m*.14)-1.8*noise);
 // Rate of rise, in m/s³. A large yet slowly changing sample is not a fast tap.
 const prior=feed[feed.indexOf(peak)-1];
 if(!prior||peak.t-prior.t>47)return invalid('missing');
 const rise=Math.max(0,n-normal(prior))*1000/(peak.t-prior.t);
 const power=Math.min(sat((value-.80)/(MAX_STRENGTH-.80)),sat((rise-53)/100));
 return {value,rise,power,reason:power?'ok':'weak'}
}
export function timing(diff){
 const d=Math.abs(diff);
 if(d<=5)return 1;
 if(d<=16)return 1-.44*(d-5)/11;
 if(d<=44)return .56*(44-d)/28;
 return 0
}
export function score(diff,measurement,practice=false){
 const d=Math.abs(diff),accuracy=timing(diff);
 if(!practice&&measurement?.reason==='missing')return {invalid:true};
 const power=practice?null:measurement.power;
 const raw=accuracy*(10+98*Math.pow(sat(power||0),1.48));
 const count=raw>0?Math.max(1,Math.min(108,Math.floor(raw+1e-9))):0;
 const grade=count===0?'miss':d<=16&&power>=.56?'perfect':'near';
 return {practice,diff,accuracy,power,reason:practice?'practice':measurement.reason,count,grade,level:stageFor(count)}
}
export class Attempt{
 constructor(target,practice,order=[]){this.order=order;this.target=target;this.practice=practice;this.phase='ready'}
 pull(t){
  if(this.phase!=='ready')return false;
  this.start=t+PULL;this.phase='aim';return true
 }
 expire(t){
   if(this.phase!=='aim'||t<this.start+PASS)return null;
   this.phase='done';
   return {...score(0,{power:0,reason:'timeout'},this.practice),diff:null,reason:'timeout',power:null,accuracy:0,count:0,level:0,grade:'miss'}
 }
 strike(t){
   if(this.phase!=='aim'||!Number.isFinite(t)||t<this.start||t>=this.start+PASS)return false;
   this.struck=t;this.lock=gauge(t-this.start,this.target);
   this.phase='swing';return true
 }
 contact(samples){
   if(this.phase!=='swing')return null;
   this.phase='done';
   return score(this.lock.diffMs,this.practice?null:impact(samples,this.struck),this.practice)
 }
}
// Each name has a distinct rise and break. Ten seconds for a full sweep, longer holds for rare final words.
export function schedule(count){
 let t=0,beats=[];
 for(let i=0;i<count;i++){
  const length=i===0?390:i===count-1?350:Math.round(83+156*Math.exp(-i/4));
  beats.push({i,show:t,shatter:t+Math.round(.72*length),end:t+length});
  t+=length
 }
 return {beats,duration:t+(count?1040:1200)}
}
export function effectAge(previous,gap,plan,done){
 const current=plan.beats[done];
 const t=previous+Math.max(0,Math.min(250,gap));
 return current?Math.min(t,current.end+33):t
}
export function swingAt(age){
 if(age<CONTACT)return DRAW*Math.cos(Math.PI*.5*Math.max(age,0)/CONTACT);
 const t=(age-CONTACT)/1000;
 return 96*(1-Math.exp(-t*4.5)*Math.cos(t*10.33))
}

// Each entry is a distinct canonical title. Break adjacent repeats of the shorter inscription.
export function shuffle(words, random=Math.random){
 const a=words.slice();
 const swap=(i,j)=>{[a[i],a[j]]=[a[j],a[i]]};
 for(let i=a.length-1;i>0;i--)swap(i,Math.floor(random()*(i+1)));
 for(let i=1;i<a.length;i++)if(a[i].short===a[i-1].short){
  const start=Math.floor(random()*a.length);
  for(let k=0;k<a.length;k++){
    const j=(start+k)%a.length;
    if(a[j].short===a[i].short||a[j].short===a[i+1]?.short||a[i].short===a[j+1]?.short||a[i].short===a[j-1]?.short)continue;
    swap(i,j);break
  }
 }
 return Object.freeze(a)
}
export function timingLabel(d){
 if(d==null)return '時間切れ';
 const q=Math.round(Math.abs(d));
 return q===0?'ぴったり':q+'ミリ秒'+(d<0?'早い':'遅い')
}
export function strengthLabel(r){
 return r.power==null?'計測なし':r.reason==='motion'?'揺れを除外':Math.round(r.power*100)+' / 100'
}
export function resultText({result:r,order}){
 const left=order.slice(r.count);
 return ['除夜の鐘　煩悩滅却'+(r.practice?'（練習）':''),
  '滅却 '+r.count+' / 108　残留 '+left.length,
  'タイミング '+timingLabel(r.diff)+'　一打の強さ '+strengthLabel(r),'',
  '消せなかった煩悩（'+left.length+'個）',
  ...(left.length?left.map((w,i)=>(i+1)+'. '+w.title):['なし。完全滅却！']),'',
  left.length?'このゲームで消せなかった上の煩悩を抱えている人は、どんな人物でしょうか。性格を決めつけず、長所やつまずきやすい場面を日常の例とともに、やさしく解説してください。':'このゲームで108個の煩悩をすべて消した人は、どんな人物でしょうか。遊びとして、想像を交えて楽しく解説してください。'
 ].join('\n')
}
