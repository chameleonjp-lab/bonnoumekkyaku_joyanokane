import ja from '../lang/ja.js?v=7';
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
 // Detect the first short normal impulse, not the largest movement of the hand.
 const early=feed.filter(s=>s.t<tap-36);
 const tail=feed.filter(s=>s.t>tap+90);
 if(!tail.length||tap-base.at(-1).t>123||!feed.some(s=>s.t<tap&&s.t>=tap-55))return invalid('missing');
 const span=k=>Math.max(...early.map(s=>s[k]))-Math.min(...early.map(s=>s[k]));
 if(Math.hypot(span("x"),span("y"))>2.6||noise>.78||early.filter(s=>mag(s)>1.68).length>2||
    early.some(s=>mag(s)>3.4)||feed.some(s=>mag(s)>30))return invalid('motion');
 let hit=null;
 for(const p of tapArea){
   if(p.t>tap+50)break;
   const i=feed.indexOf(p),prev=feed[i-1],next=feed[i+1];
   if(!prev||!next||p.t-prev.t>47||next.t-p.t>47)continue;
   const n=normal(p),m=mag(p);
   if(n<.8||n<m*.56||(n<normal(next)&&(next.z-z)*(p.z-z)>0)||n<=normal(prev))continue;
   const rise=(n-normal(prev))*1000/(p.t-prev.t);
   if(rise<=53||n-normal(prev)<n*.36)continue;
   // A gradual swing can also have a steep slope. Require a quiet lead-in
   // and a release or reversal, allowing the grip to recoil afterwards.
   const before=feed.slice(0,i).filter(s=>s.t>=p.t-90);
   const after=feed.slice(i+1).filter(s=>s.t<=p.t+65);
   if(!before.some(s=>s.t<=p.t-16&&mag(s)<Math.max(1.2,n*.28))||
      before.some(s=>s.t<=p.t-35&&mag(s)>Math.max(1.6,n*.32))||
      !after.some(s=>(s.z-z)*Math.sign(p.z-z)<n*.48))continue;
   // Reject broad one-way swings, including between sparse readings.
   const level=s=>(s.z-z)*Math.sign(p.z-z);
   let l=i,r=i;
   while(l>0&&level(feed[l-1])>=n*.5)l--;
   while(r+1<feed.length&&level(feed[r+1])>=n*.5)r++;
   const first=feed[l],last=feed[r],left=feed[l-1],right=feed[r+1];
   if(!left||!right)continue;
   const crossing=(a,b)=>a.t+(b.t-a.t)*(n*.5-level(a))/(level(b)-level(a));
   if(crossing(last,right)-crossing(left,first)>45)continue;
   hit={p,n,rise};break
 }
 if(!hit)return invalid(feed.some(s=>mag(s)>1.2)?'motion':'weak');
 const {p,n,rise}=hit;
 // A single rebound may exceed the tap. Repeated large reversals indicate shaking.
 let direction=Math.sign(p.z-z),flips=0;
 for(const s of feed){
   if(s.t<=p.t||normal(s)<Math.max(1.6,n*.55))continue;
   if(Math.sign(s.z-z)!==direction){direction=-direction;flips++}
 }
 if(flips>=2||(tail.every(s=>normal(s)>Math.max(1.35,n*.58))&&
    tail.at(-1).t>=tap+125&&normal(tail.at(-1))>=normal(tail[0])*.92))return invalid('motion');
 const value=Math.max(0,n-1.8*noise);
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
export function score(diff,measurement){
 const d=Math.abs(diff),accuracy=timing(diff);
 if(!measurement||measurement.reason==='missing')return {invalid:true};
 const power=sat(measurement.power||0);
 const p=power||0;
 // Outside the timing zone the tap alone is worth up to ten. Blend it out
 // towards the centre, so moving closer can never cost a point.
 const raw=accuracy*(10+98*Math.pow(p,1.48))+10*p*(1-accuracy)**3;
 const complete=measurement.reason==='ok'&&d<=5&&p===1;
 const count=complete?GOAL:raw>0?Math.max(1,Math.min(GOAL-1,Math.floor(raw+1e-9))):0;
 const grade=count===0?'miss':d<=16&&p>=.56?'perfect':'near';
 return {diff,accuracy,power,reason:measurement.reason,count,grade,level:stageFor(count)}
}
export class Attempt{
 constructor(target,order=[]){this.order=order;this.target=target;this.phase='ready'}
 pull(t){
  if(this.phase!=='ready')return false;
  this.start=t+PULL;this.phase='aim';return true
 }
 expire(t){
   if(this.phase!=='aim'||t<this.start+PASS)return null;
   this.phase='done';
   return {...score(0,{power:0,reason:'timeout'}),diff:null,reason:'timeout',power:null,accuracy:0,count:0,level:0,grade:'miss'}
 }
 strike(t){
   if(this.phase!=='aim'||!Number.isFinite(t)||t<this.start||t>=this.start+PASS)return false;
   this.struck=t;this.lock=gauge(t-this.start,this.target);
   this.phase='swing';return true
 }
 contact(samples){
   if(this.phase!=='swing')return null;
   this.phase='done';
   return score(this.lock.diffMs,impact(samples,this.struck))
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
export function pullAt(elapsed){
 return 96+(DRAW-96)*(.5-.5*Math.cos(Math.PI*sat(elapsed/PULL)))
}
export function swingAt(age){
 if(age<CONTACT){
  const t=sat(age/CONTACT);
  return DRAW*(1-t*t*(1.98-.98*t))
 }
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
export function timingLabel(d,t=ja){
 if(d==null)return t.timeout;
 const ms=Math.abs(d);
 const q=ms>5&&ms<6?Math.ceil(ms*10)/10:Math.round(ms);
 return q===0?t.exact:(d<0?t.early:t.late).replace('{n}',q)
}
export function strengthLabel(r,t=ja){
 if(r.power==null)return t.off;
 if(r.reason==='motion')return t.ignored;
 const n=r.power===1?100:Math.min(99,Math.max(r.power>0?1:0,Math.round(r.power*100)));
 return n+' / 100'
}
export function impactNote(r,t=ja){
 return r.reason==='motion'?t.shake:''
}
export function resultWords({result,order},side){
 return side==='gone'?order.slice(0,result.count):order.slice(result.count)
}
export function resultText(run,side='left',t=ja){
 const r=run.result;
 const lines=[t.kicker+(t===ja?'　':' · ')+t.title,
  t.purge+' '+r.count+' / 108　'+t.left+' '+(GOAL-r.count),
  t.timing+' '+timingLabel(r.diff,t)+'　'+t.power+' '+strengthLabel(r,t)];
 if(side==='score')return lines.join('\n');
 const items=resultWords(run,side),gone=side==='gone';
 const question=gone?(items.length?t.askGone:t.askNone):(items.length?t.askLeft:t.askAll);
 return [...lines,'',(gone?t.goneHead:t.leftHead)+' ('+items.length+')',
  ...(items.length?items.map((w,i)=>(i+1)+'. '+(w.label||w.title)):[t.none]),'',question].join('\n')
}
