import {inscribe,writing,WRITTEN,smooth,unit} from './brush.js?v=7';

export const DECK=-1095;
export const RELEASE=610;
export const IMPACT=RELEASE+Math.sqrt(-2*DECK/9810)*1000;
export const MUSIC=740,BRUSH=1810,CLOSE=BRUSH+WRITTEN+410,END=CLOSE+4290;
const {sin,cos,min,max,exp,PI}=Math,turn=2*PI;

// Millimetres. The first fall is ballistic. Two very short, dissipative hops
// and a radial vibration settle without pushing the rim through the floor.
export function fallPose(ms,reduce=false){
 const t=ms-IMPACT,s=(min(ms,IMPACT)-RELEASE)*.001;
 const travel=96+1170*smooth(ms/640);
 let y=-4905*max(0,s)**2;
 if(t>=0){
  const hop=t<92?t*(92-t):t<120?(t-92)*(120-t):0;
  y=DECK+.004905*max(0,hop)
 }
 const ring=t<0||t>560?0:.014*exp(-t/130)*sin(t*.096);
 const shock=t<0||reduce||t>800?0:exp(-t/189);
 // Track part of the descent. Panning before release makes the bell appear to rise.
 const tilt=.151*unit(s*1000/(IMPACT-RELEASE))**2;
 const dx=shock*(sin(t*.077)*.015+sin(t*.186)*.004);
 const dy=shock*(cos(t*.088)*.021+sin(t*.233)*.007);
 const light=t<0?0:1.64*exp(-t/160)+1.04*smooth((t-270)/670);
 return {y,travel,tilt,ring,light,dx,dy,shock,outside:ms>=640}
}

const ray=(c,x,y,r,color,mid)=>{
 if(r<1)return;
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(.36,mid);g.addColorStop(1,'#ffbf4800');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
};
function groundBurst(c,w,h,foot,t,reduce){
 const {x,y,rx,ry}=foot;
 c.save();
 if(t<0){
   const u=smooth((t+350)/350);
   if(u>0){
    c.save();c.translate(x,y);c.scale(1,ry/rx);
    const shade=c.createRadialGradient(0,0,rx*.75,0,0,rx*(1.4-.26*u));
    shade.addColorStop(0,'rgba(20,5,0,'+(.43*u)+')');shade.addColorStop(1,'#11050000');
    c.fillStyle=shade;c.beginPath();c.arc(0,0,1.45*rx,0,PI);c.fill();c.restore()
   }
   c.restore();return
 }
 c.beginPath();c.ellipse(x,y+2,rx*1.01,ry,0,0,PI);
 c.lineWidth=h*.009;c.strokeStyle='#1c0800a1';c.stroke();
 if(!reduce){
  c.save();c.translate(x,y);c.scale(1,ry/rx);
  for(let j=0;j<3;j++){
   const u=unit((t-98*j)/625);
   if(u<=0||u>=1)continue;
   // The far half is occluded by the solid bell.
   c.beginPath();c.arc(0,0,rx*(1+2.78*u),0,PI);
   c.strokeStyle=j?'#fcc56d':'#fff3bd';c.lineWidth=2+(1-u)*6;c.globalAlpha=1-u;c.stroke()
  }
  c.restore();
  for(let j=0;j<108;j++){
   const a=(j*.618034%1)*PI,speed=(j*.3571%1),u=unit(t/(540+640*speed));
   const r=1+u*(.32+1.5*speed);
   const px=x+rx*cos(a)*r,py=y+ry*sin(a)*r-h*(.08+.28*(j*.213%1))*4*u*(1-u);
   c.globalAlpha=(1-u)*.91;c.fillStyle=j%3?'#ffcd71':'#fff9d0';
   c.fillRect(px,py,1.4+speed*2,1.3+u*4)
  }
 }
 c.globalAlpha=1-smooth(t/780);
 ray(c,x,y+ry,w*.68,'#fff9d5','#ffbd4088');
 c.globalAlpha=smooth((t-110)/1110);
 ray(c,x,y+ry,.34*w+h*1.55*smooth(t/1140),'#fffffb','#fff4cd');
 c.restore()
}

function crest(c,x,y,r,angle){
 c.save();c.translate(x,y);c.rotate(angle);
 const grad=c.createLinearGradient(0,0,0,-r);
 grad.addColorStop(0,'#d79136');grad.addColorStop(.45,'#ffe297');grad.addColorStop(1,'#fffdeb');
 c.fillStyle=grad;c.strokeStyle='#b98435';c.lineWidth=.75;
 c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-r*.37,-r*.25,-r*.25,-r*.63,0,-r);
 c.bezierCurveTo(r*.25,-r*.63,r*.37,-r*.25,0,0);c.fill();c.stroke();
 c.globalAlpha*=.55;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-r*.05,-r*.4,0,-r*.91);c.stroke();c.restore()
}
function lightWorld(c,w,h,elapsed,reduced){
 // The storm clears to a high, pearl-coloured sky above layers of gold-edged mist.
 const t=reduced?0:elapsed;
 const g=c.createLinearGradient(0,0,0,h);
 g.addColorStop(0,'#e3b15b');g.addColorStop(.135,'#fff3cd');g.addColorStop(.42,'#fffef6');
 g.addColorStop(.64,'#fff6d7');g.addColorStop(.85,'#efc47b');g.addColorStop(1,'#d68c36');
 c.fillStyle=g;c.fillRect(0,0,w,h);
 const x=w*.5,y=h*.432,r=w*.488;
 c.save();c.translate(x,y);c.rotate(t*.000016);
 for(let i=0;i<54;i++){
  c.rotate(turn/54);
  c.beginPath();c.moveTo(0,0);c.lineTo(-h*.022,-h);c.lineTo(h*.023,-h);c.closePath();
  c.fillStyle=i%2?'#fffef635':'#ffc75c20';c.fill()
 }
 c.strokeStyle='#bc831c58';c.lineWidth=.9;
 for(const rad of [.78,.835,.93,.955,1,1.34,1.38]){
  c.beginPath();c.arc(0,0,r*rad,0,turn);c.stroke()
 }
 for(let i=0;i<18;i++){
  c.rotate(turn/18);
  c.beginPath();c.moveTo(0,-r*.25);c.bezierCurveTo(-r*.1,-r*.45,-r*.25,-r*.61,0,-r*.915);
  c.bezierCurveTo(r*.25,-r*.61,r*.1,-r*.45,0,-r*.25);c.stroke();
  c.beginPath();c.arc(0,-r*.955,2.3,0,turn);c.fillStyle='#bf8e3ca1';c.fill()
 }
 c.restore();
 // A current of fine dust and flakes travels upwards. Every position is deterministic.
 for(let j=0;j<108;j++){
  const u=j*.618%1,v=(j*.3162+1-(t*.000045*(.35+j%7*.15))%1)%1;
  const px=u*w+sin(t*.00072+j)*9,py=v*h;
  c.save();c.translate(px,py);c.rotate(1.45*j+t*.00086);
  c.fillStyle=j%3?'#fffefade':'#bc7914aa';
  const s=1.1+3*(j*.58%1);c.fillRect(-s/2,-s/2,s,s*(.65+.3*cos(t*.002+j)));c.restore()
 }
 for(let j=0;j<4;j++){
  c.beginPath();c.moveTo(0,h);
  for(let i=0;i<=64;i++){
   const u=i/64,z=u*11-.00005*t+j*2.7;
   c.lineTo(u*w,h*(.803+j*.04+.16*sin(PI*u)+.025*sin(z)+.012*sin(z*3.17)+.009*cos(z*7)))
  }
  c.lineTo(w,h);c.closePath();
  c.fillStyle=['#ce9a4366','#b37a38a6','#8a562cba','#60311bc9'][j];c.fill();
  c.strokeStyle='#fff0bb';c.lineWidth=1.2;c.stroke()
 }
 for(const side of [-1,1]){
   c.save();c.translate(side===1?0:w,h);c.scale(side,-1);
   for(let k=0;k<4;k++){
    const u=k*.17*w,v=k%2?.028*h:0;
    for(let a=1;a<=5;a++){
     c.beginPath();c.arc(u,v,a*w*.022,0,PI);
     c.strokeStyle='#ffdb7899';c.lineWidth=.85;c.stroke()
    }
   }
   c.restore()
 }
 const open=smooth((elapsed-CLOSE+600)/1970);
 ray(c,w*.5,h*.97,w*.47,'#fffdf5','#fff2c2ac');
 for(let j=5;j>=0;j--)for(let sign of j?[1,-1]:[1]){
  const angle=sign*j*(.20+.105*open);
  crest(c,w*.5,h*.975,w*(.118+.116*open)*(1-.042*j),angle)
 }
 const wash=c.createRadialGradient(x,y,0,x,y,w*.47);
 wash.addColorStop(0,'#fffef6');wash.addColorStop(.49,'#fff9e3c9');wash.addColorStop(1,'#fff6d900');
 c.fillStyle=wash;c.fillRect(0,0,w,h)
}
function impress(c,w,h,age,size,top,reduced){
 if(age<0)return;
 const u=smooth(age/280);
 const s=size*.226*(reduced?1:1+.48*(1-u)),x=w/2-size*.67,y=top+size*4.02;
 c.save();c.translate(x,y);c.rotate(-.086);c.globalAlpha*=u;
 c.fillStyle='#ad2c17';c.fillRect(-s/2,-s/2,s,s);c.strokeStyle='#fcdf9b';c.lineWidth=s*.036;
 c.strokeRect(-s*.423,-s*.423,s*.846,s*.846);
 c.beginPath();c.arc(0,0,s*.308,0,turn);c.stroke();
 for(let j=0;j<8;j++){
  c.rotate(PI*.25);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-s*.12,-s*.14,0,-s*.29);
  c.quadraticCurveTo(s*.12,-s*.14,0,0);c.stroke()
 }
 c.restore()
}
export function paintEnding(fx,foot,age){
 const {w,h,c,reduce}=fx,t=age-IMPACT;
 c.save();c.clearRect(0,0,w,h);
 if(t<0&&!fx.lite)fx.ambient(age);
 if(t<1520)groundBurst(c,w,h,foot,t,reduce);
 if(t>540){
  c.globalAlpha=smooth((t-540)/930);lightWorld(c,w,h,t,reduce);
  // A single soft exposure, never a repeating strobe.
  c.save();c.globalAlpha*=1-smooth((t-1060)/900);c.fillStyle='#fffbea';c.fillRect(0,0,w,h);c.restore();
  if(t>=BRUSH){
   const {size,top}=inscribe(c,t-BRUSH,w,h,reduce);
   impress(c,w,h,t-CLOSE,size,top,reduce)
  }
  const fade=smooth((t-END+580)/580);
  if(fade){c.fillStyle='rgba(48,12,3,'+fade*.94+')';c.fillRect(0,0,w,h)}
 }
 c.restore()
}

export class Awakening{
 constructor(){this.age=0;this.stroke=0;this.landed=false;this.music=false;this.closed=false}
 resume(audio,musicEnabled){
  const t=this.age-IMPACT;
  // Restore only a sustained tail, never replay attacks after app switching.
  for(const [name,gain,offset,length] of [
    ['landing',1,t,7100],['stillness',.56,t-MUSIC,10400],['cadence',.78,t-CLOSE,4150]
  ]){
   if(offset>=0&&offset<length&&!audio.voices?.some(v=>v.cue===name&&!v.fading)&&(name!=='stillness'||musicEnabled))audio.cue(name,gain,0,0,offset)
  }
 }
 next(gap,audio,musicEnabled){
  // Time lost loading a frame cannot skip the collision or a complete stroke.
  const before=this.age;
  const dt=min(before<IMPACT?68:155,max(0,gap));
  let age=before+dt;
  if(!this.landed&&age>=IMPACT){
   age=IMPACT;this.landed=true;
   if(!audio.cue('landing',1)){
    audio.cue('taiko',.73);audio.hit('perfect',null,1)
   }
  }
  if(!this.music&&age>=IMPACT+MUSIC){
   this.music=true;if(musicEnabled)audio.cue('stillness',.56)
  }
  const row=writing[this.stroke];
  if(row&&age>=IMPACT+BRUSH+row.start){
    age=min(age,IMPACT+BRUSH+row.start+row.duration*.45);
    this.stroke++;
    audio.cue('stroke'+(row.index+row.column)%3,.105+min(row.length,80)*.00086,row.duration*.97)
  }
  if(!this.closed&&age>=IMPACT+CLOSE){
   this.closed=true;
   if(!audio.cue('cadence',.78)){
    audio.cue('taiko',.6);audio.cue('matsuri',.49,2700,270);audio.cue('taiko',.64,540,3110)
   }
  }
  this.age=age;
  return age>=IMPACT+END
 }
}
