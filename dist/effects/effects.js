import {rng,clamp,mix,cos,sin,tau,exp,pow,abs,min,max} from '../scene/forge.js?v=4'
import {wordShape,inscription} from './ink.js?v=4'
import {stageFor} from '../game/core.js?v=4'
export const levels=[
 {rays:0,sparks:0},
 {rays:10,sparks:30},                      // glints
 {rays:14,sparks:44,waves:1},               // pressure wave
 {rays:19,sparks:62,waves:2,leaves:6},      // bronze petals
 {rays:24,sparks:79,waves:2,leaves:8,bloom:1},
 {rays:28,sparks:99,waves:3,leaves:10,bloom:1,forks:2},
 {rays:36,sparks:119,waves:3,leaves:14,bloom:2,forks:3},
 {rays:42,sparks:140,waves:4,leaves:19,bloom:2,forks:4,columns:5},
 {rays:48,sparks:166,waves:4,leaves:24,bloom:3,forks:5,columns:8},
 {rays:60,sparks:202,waves:5,leaves:30,bloom:3,forks:7,columns:12,halo:1},
 {rays:84,sparks:266,waves:6,leaves:40,bloom:4,forks:9,columns:16,halo:2}
]
const hot=['#ffeec1','#ff9525','#fffef3','#ffbf36','#fff2aa'];
const ease=x=>1-(1-clamp(x))**3;
export class Effects {
 constructor(canvas){
  this.el=canvas;this.c=canvas.getContext('2d');this.reduce=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  this.random=rng(777);this.snow=Array.from({length:124},()=>[this.random(),this.random(),this.random()]);
  this.reset()
 }
 reset(){this.fx=[];this.shocks=[];this.level=0;this.lastBreak=-10000;this.lastStage=-10000;this.done=0;this.glyph=null}
 resize(w,h,points){
  let r=min(window.devicePixelRatio||1,this.lite?1:1.75,Math.sqrt(990000/(w*h)));
  this.el.width=Math.round(w*r);this.el.height=Math.round(h*r);this.c.setTransform(r,0,0,r,0,0);
  this.w=w;this.h=h;this.points=points
 }
 glow(x,y,r,opacity,color='255,140,22'){
  if(opacity<.003||r<.1)return;
  const c=this.c,g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'rgba('+color+','+min(1,opacity)+')');
  g.addColorStop(.38,'rgba('+color+','+opacity*.31+')');g.addColorStop(1,'rgba('+color+',0)');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 scatter(t,x,y,n,l,leaf=false){
  const r=this.random,w=this.w;
  if(this.lite)n=Math.ceil(n*.35);
  for(let i=0;i<n;i++){
   let a=(r()+i)*tau/n,speed=w*(.88+r()*(1.68+l*.235)),v=.3+.75*r();
   this.fx.push({t,x,y,vx:cos(a)*speed,vy:sin(a)*speed-.13*w,life:v,spin:r()*13-6,sz:.0025+r()*.008,leaf,color:hot[i%5]})
  }
 }
 wave(t,x,y,l,fin=false){
  let mode=levels[l];if(!mode?.rays)return;
  this.shocks.push({t,x,y,l,fin});
  this.scatter(t,x,y,mode.sparks,l);
  if(mode.leaves)this.scatter(t,x,y,mode.leaves,l,true);
  const limit=this.lite?125:425;if(this.fx.length>limit)this.fx.splice(0,this.fx.length-limit)
 }
 breakWord(t,i,l){
  const {w,points}=this,[x,y]=points.ink,r=this.random;
  this.done=i+1;this.lastBreak=t;
  for(const g of wordShape(this.order[i].short,w)){
   for(const part of g.parts){
    let {size,offset}=g,angle=Math.atan2(part.y,part.x+offset/size*.14)+r()*.86-.43;
    const speed=w*(1.65+r()*(1.71+l*.19))*(this.reduce?.44:1);
    this.fx.push({t,x:x+offset+part.x*size,y:y+part.y*size,part,size,vx:cos(angle)*speed,vy:sin(angle)*speed*1.83-w*.17,life:.34+r()*.24,spin:r()*14-7,color:hot[~~(r()*5)]})
   }
  }
  this.scatter(t,x,y,20+l*4,l);
  this.shocks.push({t,x,y,l:0,fin:false});
  const budget=this.lite?125:425;if(this.fx.length>budget)this.fx.splice(0,this.fx.length-budget)
 }
 drawShock(item,t){
  const {x,y,l,fin}=item,c=this.c,w=this.w,mode=levels[l];
  const a=(t-item.t)/(fin?1010:l?730:245);if(a<0||a>=1)return;
  c.save();c.translate(x,y);c.globalAlpha=(1-a)**1.5*(this.reduce?.41:1);
  const span=w*ease(a)*(.87+l*.089)*(fin?1.2:1);
  if(l){
   this.glow(0,0,w*(.24+.04*l),.79,'255,169,61');
   if(l>=4&&!this.lite){
    this.glow(0,0,w*(.18+.014*l),.54,'255,212,99');
    if(span>0){
     const r=c.createRadialGradient(0,0,span*.75,0,0,span*1.1);
     r.addColorStop(0,'#ff801100');r.addColorStop(.6,'#ff9d2236');
     r.addColorStop(.704,'#fff6b5bb');r.addColorStop(.744,'#ffaf2b47');r.addColorStop(1,'#ff842000');
     c.fillStyle=r;c.fillRect(-span*1.1,-span*1.1,span*2.2,span*2.2)
    }
   }
   for(let j=0;j<mode.rays;j+=this.lite?2:1){
    c.rotate(tau/mode.rays*(this.lite?2:1));
    const len=span*(.4+.65*abs(cos(j*46.84))),q=2+j%6;
    c.fillStyle=j%3?'#ffad334c':'#fffbcebc';
    c.beginPath();c.moveTo(w*a*.3,-q);c.lineTo(len,0);c.lineTo(w*a*.3,q);c.fill()
   }
   for(let j=0;j<(mode.forks||0);j++){
    c.rotate(tau/mode.forks);
    c.strokeStyle=j%2?'#ffe398':'#fffbe9';c.lineWidth=1.28;c.beginPath();c.moveTo(0,0);
    for(let k=1;k<=14;k++)c.lineTo(k*span*.084,14*sin(k*91+j*41)+7*cos(4*k+j));
    c.stroke()
   }
  }
  for(let k=0;k<(mode.waves||1);k++){
   let radius=span*(1-k*.107);c.lineWidth=(k===0?4.1:1.35)*(1-a);
   c.strokeStyle=k%2?'#ff8d1c':'#fff6b2';c.beginPath();c.ellipse(0,0,radius,radius*(k%2?.42:1),.07,0,tau);c.stroke()
  }
  c.restore()
 }
 flower(t,l,fade){
   const mode=levels[l];if(!mode?.bloom)return;
   let w=this.w,c=this.c,[x,y]=this.points.ink;
   c.save();c.translate(x,y);
   if(mode.columns){
    for(let j=0;j<mode.columns;j++){
     let a=j/mode.columns*tau,dx=sin(a)*w*.49,dy=w*cos(3*a+t*.001)*.4;
     c.globalAlpha=fade*(.12+.09*sin(a+t*.005));c.fillStyle='#ffc44f';c.fillRect(dx,dy-w*1.1,j%2?6:2,w*1.72)
    }
   }
   if(l>=6&&!this.lite){
     // Near and far arcs pass the central word at different inclinations.
     c.save();c.lineCap='round';
     for(let b=0;b<(l>8?3:2);b++){
       c.rotate(1.71);
       const q=t*.0032+b*1.5;
       for(let j=0;j<6;j++){
        let a=q-j*.38,rx=w*(.37+.038*b),ry=w*.15;
        c.globalAlpha=.62*fade*(1-j*.145);c.lineWidth=(3.65-j*.52)*w/420;
        c.strokeStyle=j>2?'#ffa529':'#fff7c8';
        c.beginPath();c.ellipse(0,0,rx,ry,0,a-.4,a);c.stroke();
        if(!j)this.glow(rx*cos(a),ry*sin(a),w*.073,.87,'255,184,49')
       }
     }
     c.restore()
   }
   for(let k=0;k<mode.bloom;k++){
    c.save();
    let r=w*(.328+.122*k)*(.97+.042*sin(t*.004)),m=8+k*4;
    c.rotate((k%2?1:-1)*t*.00021+k*.28);
    c.strokeStyle=k%2?'#ffae36':'#fff6aa';c.lineWidth=k===0?1.5:1;
    c.globalAlpha=fade*(.43+.13*cos(t*.003+k));
    c.beginPath();for(let j=0;j<m;j++){
     c.rotate(tau/m);c.moveTo(.32*r,0);
     c.bezierCurveTo(r*.53,-r*.25,r*.81,-r*.14,r,0);
     c.bezierCurveTo(r*.81,r*.14,r*.53,r*.25,.32*r,0);c.closePath()
    }
    c.stroke();c.beginPath();c.arc(0,0,r,0,tau);c.stroke();c.restore()
   }
   if(mode.halo){
    for(let k=0;k<mode.halo;k++){
     c.rotate(t*.00019*(k?-2:1));c.globalAlpha=.76*fade;
     for(let j=0;j<108;j+=this.lite?3:1){
      c.rotate(tau/108*(this.lite?3:1));c.fillStyle=j%3?'#ffae46':'#fffad5';c.fillRect(w*(.435+.15*k),0,(j%3?6:16),j%3?1:2.2)
     }
    }
   }
   c.restore()
 }
 // Fans of gold leaf sweep from the impact into all four corners. A pair
 // of offset wavefronts at the bell skirt follows each new pulse.
 burst(t,l,fade){
  const c=this.c,w=this.w,h=this.h,[x,y]=this.points.ink,by=this.points.boss[1];
  if(this.reduce)return;
  const p=clamp((t-this.lastBreak)/231),u=ease(p),n=12+l*4;
  c.save();
  c.translate(x,y);
  if(p<1)for(let j=0;j<2;j++){
   c.globalAlpha=fade*(1-p)*(.49+j*.24);
   c.fillStyle=j?'#fff2ad':'#ff8726';
   c.beginPath();
   for(let i=j;i<n;i+=2){
    const a=i*tau/n+.31*cos(13*i+this.done),dx=cos(a)*w,dy=sin(a)*h;
    const b=.15+.42*u, len=b+.12+(.17+.14*sin(i*44.7))*u,sz=w*(.002+.007*(1+sin(i*17)));
    c.moveTo(dx*b,dy*b);c.lineTo(dx*len-sin(a)*sz,dy*len+cos(a)*sz);
    c.lineTo(dx*(len+.11),dy*(len+.11));c.lineTo(dx*len+sin(a)*sz,dy*len-cos(a)*sz);c.closePath()
   }
   c.fill()
  }
  c.translate(0,by-y);
  for(let j=0;j<2+(l>5);j++){
   let q=(t/681+j*.31)%1;
   c.globalAlpha=fade*(1-q)*.87;c.strokeStyle=j===1?'#fff3bd':'#ffbb46';
   c.lineWidth=1+w*.006*(1-q);c.beginPath();c.ellipse(0,w*.21+q*w*.21,w*(.33+q*.61),w*(.026+.18*q),0,0,tau);c.stroke()
  }
  c.restore()
 }
 particles(t){
   let w=this.w,c=this.c;
   if(this.lite)c.globalCompositeOperation='source-over';
   this.fx=this.fx.filter(p=>{
    const s=(t-p.t)*.001,u=s/p.life;if(u>=1)return false;
    if(u<0)return true;
    let f=(1-exp(-2.14*s))*.467,dx=p.x+f*p.vx,dy=p.y+f*p.vy+w*s*s*.44;
    if(dx<-.14*w||dx>1.14*w||dy<-.15*w||dy>this.h*1.3)return false;
    c.globalAlpha=clamp((1-u)*1.68);c.fillStyle=p.color;
    if(p.part){
     c.save();c.translate(dx,dy);c.rotate(p.spin*s);
     let q=p.size*(1.04-u*.68);c.scale(q,q);c.translate(-p.part.x,-p.part.y);
     c.fill(p.part.piece,'evenodd');c.restore()
    }else if(p.leaf){
     c.save();c.translate(dx,dy);c.rotate(s*p.spin);c.scale(.38+abs(cos(s*7)),1);
     c.beginPath();c.moveTo(0,-8);c.quadraticCurveTo(7,1,0,9);c.quadraticCurveTo(-7,1,0,-8);c.fill();c.restore()
    }else{
     let z=p.sz*w*(1-.74*u);c.beginPath();c.moveTo(dx,dy-z);c.lineTo(dx+z,dy);c.lineTo(dx-p.vx*.044*(1-u),dy-(p.vy+.88*w*s)*.044*(1-u));c.fill();c.fillRect(dx-z/2,dy-z/2,z,z)
    }
    return true
   });c.globalAlpha=1
 }
 ambient(t){
  const {w,h,c,points}=this; c.globalCompositeOperation='lighter';
  this.glow(...points.moon,w*.17,.24,'141,190,255');
  for(let pt of points.lamps){
    this.glow(...pt,w*.27,.39+.04*sin(t*.004),'255,127,29');
    this.glow(...pt,w*.136,.44,'255,184,73')
  }
  this.glow(.13*w,.46*h,.29*w,.118,'255,144,32');
  this.glow(.86*w,.372*h,.3*w,.12,'92,164,252');
  c.fillStyle='#cccfff';
  for(const [a,b,s] of this.snow){
   let x=w*(a+.041*sin(t*.00042+63*s)),y=h*((b+t*(.000024+.000051*s))%1);
   c.globalAlpha=.19+.45*s;
   if(s<.7&&abs(x-w*.5)<.34*w&&y<h*.65)continue;
   const r=w*(.00086+.00209*s);c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over'
 }
 paint(now,age,run){
  const {w,h,c,points}=this;
  c.clearRect(0,0,w,h);if(!run||!this.lite)this.ambient(this.reduce?0:now);
  if(!run)return;
  let {result,plan}=run;
  this.order=run.order;
  let level=run.demo&&!run.bench?result.level:min(result.level,stageFor(this.done+1));
  if(this.level===0&&level){
   this.level=level;this.wave(0,...points.boss,result.level);
  }
  const key=plan.beats[this.done];
  let draw=null;
  if(key&&age>=key.show){
   const shown=this.glyph===key.i;
   this.glyph=key.i;
   if(shown&&age>=key.shatter){
    this.level=level;this.breakWord(age,key.i,level);
    if(this.done===result.count)this.wave(age,...points.ink,level,true);
    else if(stageFor(this.done)>stageFor(this.done-1))this.wave(age,...points.boss,Math.max(1,stageFor(this.done)));
   }else draw=key
  }
  // Never skip a name. With slow refresh, draw the next word as the previous one's shards fly.
  let rising=plan.beats[this.done];
  if(!draw&&rising&&age>=rising.show){draw=rising;this.glyph=draw.i}
  c.save();c.globalCompositeOperation='lighter';
  if(result.count){
    if(age<plan.duration){
      this.burst(age,level,clamp((plan.duration-age)/800));
      this.flower(age,level,clamp(age/330)*clamp((plan.duration-age)/600)*(this.reduce?.45:1))
    }
    this.shocks=this.shocks.filter(a=>age-a.t<(a.fin?1010:a.l?730:245));
    for(let a of this.shocks)this.drawShock(a,age);
    this.particles(age);
    if(!this.reduce)this.glow(...points.ink,w*.24,.21*clamp(1-(age-this.lastBreak)/181))
  }else this.glow(...points.boss,w*.22,.37*exp(-age/340),'255,216,125');
  c.restore();
  if(draw){
   let q=ease((age-draw.show)/(draw.shatter-draw.show)*1.97);
   if(age>draw.shatter)q=1;
   if(draw.i>0)q=max(q,this.lite?.86:.56);
   const [x,y]=points.ink,[sx,sy]=points.boss;
   const hx=mix(sx,x,q),hy=mix(sy,y,q);
   this.glow(hx,hy,w*.55,.98,'14,6,3');
   inscription(c,wordShape(this.order[draw.i].short,w),hx,hy,.11+q*.96,true)
  }
 }
}
