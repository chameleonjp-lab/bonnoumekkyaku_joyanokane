import {Forge,V,tau,cos,sin,pow,abs,noise,max,min,hypot,exp,lit,profile,strand,up,tint,clamp,blend} from './forge.js?v=7';
import {Quaternion,DynamicDrawUsage} from '../lib/three.module.min.js';

// In millimetres, +Y follows the rope, +Z faces the player.
const qaxis=V(.224,.965,-.147).normalize();
export const origin=V(51,92,2890), gripQ=new Quaternion().setFromUnitVectors(up,qaxis);
export const local=(x,y,z)=>V(x,y,z).applyQuaternion(gripQ).add(origin);
const sq=x=>x*x, bell=x=>exp(-x*x);
function hand(f,S){
 // One reflection across the sagittal plane. Turning either wrist is a rotation,
 // never a second reflection. Both thumbs oppose the fingers on the near side.
 const right=S===1,h=right?0:-125,turn=right?.083:-.164,cs=cos(turn),sn=sin(turn);
 const p=(x,y,z)=>V(S*x*cs+z*sn,h+y,z*cs-S*x*sn);
 const first=()=>f.p.length/3,handStart=first();
 const marks={side:S,center:h,start:handStart,fingers:[]};
 const skin=(n,l,k=1,red=0)=>{
   const warm=clamp(-n.x*.6+n.y*.4+.21),cool=clamp(n.x*.6+.19);
   const fine=.062*(noise(l.x*1.2,l.y+l.z*.74)-.5)+.09*(noise(l.z*.12,l.y*.24+l.x*.16)-.5);
   const cavity=clamp((26-hypot(l.x,l.z))*.1);
   const tintK=(.99+fine)*(1-.23*cavity)*k;
   const x=S*l.x,y=l.y-h;
   const blendZone=clamp((x-16)/16)*clamp((l.z+8)/11)*clamp((n.z+.43)/.89);
   const c=lit([160+red,107-red*.21,82-red*.16],n,21,.78);
   const color=[c[0]+40+warm*26,c[1]+26+warm*17+cool*4,c[2]+21+warm*9+cool*14];
   if(blendZone>0){
     // A continuous thenar eminence across the three intersecting joint patches.
     const fold=y+10-.31*(x-35)+2*sin(x*.077);
     const line=x-35-.011*sq(y+8);
     const k1=.84+.19*clamp((y+22)*.026)+.14*clamp((x-27)*.033)-.24*bell((y-21)*.123)*bell((x-24)*.088)+.125*bell((x-36)*.075)*bell((y-1)*.058);
     const compression=.22*bell((x-23)*.139)*bell((y+3)*.034);
     const k2=1-.168*bell(fold*.83)+.045*bell((fold-1)*.69)-.157*bell(line*.48)+.052*bell((line-2)*.29)-compression;
     const tendons=clamp((x-48)/12)*(.054*cos(.31*y+.08*x)-.14*bell((x-64+sin(y*.19)*2)*.87)-.08*bell((x-59+.05*y)*.84));
     const palm=tint(right?[152,91,64]:[157,99,76],k1*k2+tendons);
     return tint(blend(color,palm,blendZone*.96),tintK+(1-k)*blendZone*.65)
   }
   return tint(color,tintK)
 };
 // The palm and wrist share a surface. A row of four tendons fans out from
 // the wrist and ends at the knuckles. Creases displace this same surface.
 const arm=[p(177,-67,126),p(123,-39,80),p(88,-21,49),p(64,-11,28),p(49,-6,13),p(34,-2,-3),p(17,0,-18),p(-1,1,-26),p(-16,.2,-22),p(-24,.6,-14)];
 const radii=[[0,36,33],[.117,33,28],[.22,29,23],[.30,29,21],[.37,32,21],[.48,38,23],[.58,42,20],[.68,43,16],[.79,43,13.2],[.89,40,12],[.955,36,10],[1,22,1]];
 marks.wrist=[first()+24*49,48];
 f.pipe(arm,t=>profile(radii,t),(n,l,u,v)=>{
   const x=l.x*S,y=l.y-h,dorsal=clamp(-n.z*1.64)*clamp((v-.32)*5);
   const front=clamp(n.z*1.45),wrist=clamp((v-.07)*7)*clamp((.53-v)*8);
   const r=cos((y+2+3*v-.054*x)*.31*(1+.29*clamp((.8-v)*3)));
   const knuckle=bell((v-.882)/.078),valley=(1-r)*.5;
   const vein=bell((y+6-15*sin(v*7.2))*.31)+.67*bell((y-13+8*cos(v*13))*.42);
   let dx=(1.13*r+knuckle*(2.4+1.69*r)+1.23*vein)*dorsal;
   let shade=1.+(.054*r+.107*vein-.19*knuckle*valley)*dorsal;
   const flex=cos(.31*y+sin(x*.049)*1.8);
   dx+=wrist*(.73*flex+.65*vein)*front;
   const shift=.006*sin(.15*y)+.000014*y*y;
   const band=bell((v-.291-shift)*132)+.63*bell((v-.327+.008*sin(y*.14))*164)+.45*bell((v-.256+.012*sin(y*.1))*138);
   const knuckleLines=knuckle*pow(max(0,cos(204*v+sin(y*.37)*1.45)),8);
   const crease=front*band+.86*knuckleLines*dorsal;
   dx-=.52*crease;shade-=.23*crease;
   dx+=.9*bell((v-.438)*12)*bell((y+21)*.08);
   l.addScaledVector(n,dx);n.y+=.21*sin((y+2+3*v)*.31)*dorsal;n.normalize();
   return skin(n,l,shade*(.62+.38*clamp((v-.064)*6)),knuckle*7)
 },48,108);
 marks.palmEnd=first();
 // The thumb pad and the heel of the hand fill the space behind the folded digits.
 f.pipe([p(56,-10,12),p(43,-10,11),p(36,-5,13),p(33,7,17),p(32,17,19),p(33,24,24)],
   t=>profile([[0,12,10],[.26,22,18],[.49,24,17],[.72,19,14],[1,7,4]],t),
   (n,l,u,v)=>{
    const y=l.y-h,x=l.x*S;
    const a=bell((y+14-.33*(x-35)+2*sin(x*.077))*.78)+.61*bell((y+9-.23*(x-35))*.52);
    const b=bell((x-39-.011*sq(y+12))*.42);
    l.addScaledVector(n,-.52*a-.7*b);
    return skin(n,l,(1-.17*a-.11*b)*(.79+.21*clamp((x-15)/23)),8)
   },26,30);
 for(let j=0;j<4;j++){
   const y=[30.1,10.25,-10.65,-28.9][j],r=[11.32,12,11.43,9.92][j];
   const e=[19,23,20,11][j]+(right?0:1.4),rise=[-3,-.8,1,3.5][j]+(right?.22:-.52);
   const a=[0,-1,.4,3][j],start=first();
   const nodes=[p(-10,y,-22),p(-22+a,y+.5,-16),p(-27+a,y+1,-4),p(-26+a,y-.4,11-j*.63),
    p(-17+a,y-.8,22-j*.5),p(-4+a,y+rise*.6-(j===2?1.02:0),26.3-j*.58),p(8,y+rise,25.5-j*.52),p(e-2,y+rise,22-j*.3),p(e+2.2,y+rise,16.6),p(e+3.3,y+rise,12.9)];
   const g=[[0,.64],[.14,1.03],[.22,.975],[.27,.948],[.355,1.048],[.397,1.062],[.46,.98],[.55,.97],[.623,.952],[.712,.999],[.78,.93],[.868,.872],[.923,.76],[.964,.55],[.99,.313],[1,.01]];
   const folds=[.253,.331,.352,.379,.422,.674,.694];
   marks.fingers.push({root:[start+10*25,24],tip:[start+72*25,24]});
   f.pipe(nodes,v=>{let t=r*profile(g,v);return [t,t*1.045]},(n,l,u,v)=>{
     const seam=clamp((abs(n.y)-.39)*1.66);
     const arc=sin(u*tau),dorsal=clamp((n.z-n.x*S+.18)*1.35);
     let valley=0,ridge=0;
     for(const t of folds){
       let offset=(v-t+(.024+.002*j)*arc+.012*sin(14*u+j+36*t)+.011*sin(33*t+j))*(t<.5?116:134);
       valley+=bell(offset);ridge+=bell(offset-1.35)
     }
     const joint=bell((v-.383)*12)+bell((v-.68)*22);
     const bias=(.56+.44*dorsal)*(.7+.3*abs(arc));
     const pad=clamp((n.z-.33)*1.5);
     // Sharper on the buckle of the finger, softer on the compressed pad.
     l.addScaledVector(n,bias*(.15*ridge-.33*valley)-.52*seam-.64*pad+.31*joint);
     const thumbShadow=bell((l.x*S-12)/22)*bell((l.y-h-23)/15)*pad;
     const end=clamp((v-.67)*4.15);
     let occl=1-.31*seam+(.064*ridge-.195*valley)*bias-.18*end-.28*thumbShadow;
     if(j===3)occl*=.96;
     return skin(n,l,occl,7+joint*6)
   },24,72);
 }
 // Shape the thumbnail on the distal phalanx itself. Its sides curve with
 // the pad, terminating at a recessed cuticle and a pale free edge.
 const thumb=[p(52,3,12),p(42,14,17),p(36,26,24),p(31,33,30),p(24,35,35.5),p(16,32,39.5),p(7,26.6+(right?0:2.4),40.1),p(-2,22+(right?0:2.3),38)];
 const tr=[[0,11,9],[.18,18,17],[.32,17,16],[.48,15,14],[.58,13,13],[.665,13.7,13.2],[.728,12.2,11.5],[.81,12.35,11.2],[.89,11,10.4],[.942,8.8,7.1],[.981,5.5,4.7],[1,.15,.15]];
 marks.thumbStart=first();
 const sides=40,rows=77;
 f.pipe(thumb,t=>profile(tr,t),(n,l,u,v)=>{
   const d=l.y-h;
   const crease=pow(max(0,cos((v-.642)*135+sin(u*tau*2)+.83*sin(u*tau*4))),6)*bell((v-.642)*14);
   const cross=bell((v-.534+.013*sin(14*u))*105)*.66;
   const fold=(crease+cross)*clamp(n.z+.39);
   l.addScaledVector(n,-.68*fold);
   const x=l.x*S,dx=x-9,dy=d-(right?27.7:29.7);
   const a=(dx*.878+dy*.479)/8.35,b=(dy*.878-dx*.479)/7.26;
   const edge=pow(abs(a)**3+abs(b)**2.45,.37);
   if(v>.62&&n.z>.4&&edge<1.33){
    const plate=clamp((1.04-edge)*7.7),groove=bell((edge-1.055)*11);
    l.addScaledVector(n,.62*plate-.36*groove);
    const c=skin(n,l,1-.3*groove,4);
    const horn=blend([198,127,102],[245,190,148],.45*bell((a+.86)*5)+.35*bell((a-.64)*3));
    const gloss=bell((b-.29)*6)*bell((a-.06)*1.6);
    return blend(c,tint(horn,.73+.2*n.y+.17*n.z+.18*gloss),plate)
   }
   return skin(n,l,1-.23*fold-.1*max(0,-n.y),7)
 },sides,rows,V(0,0,1));
 marks.thumbTip=[first()-(sides+1),sides];
 marks.sleeve=first();
 // Continuous inner lining, turned hem and outer cloth. Contact shadows
 // and cloth pleats are attached to this geometry through the whole draw.
 const path=[p(162,-60,112),p(121,-36,81),p(105,-30,66),p(107,-31,67),p(111,-34,72),p(122,-40,81),p(150,-59,103),p(202,-97,126),p(269,-162,151),p(364,-285,214),p(470,-438,280)];
 const cuts=[[0,34,32],[.094,43,41],[.18,49,45],[.23,52,48],[.32,54,51],[.35,55,50],[.405,52,48],[.48,70,61],[.57,67,65],[.675,87,76],[.8,106,91],[1,145,118]];
 // Orient sections with the outward arm even when the hem turns back.
 const axis=V().subVectors(path[8],path[3]).normalize(),B=V().crossVectors(axis,up).normalize().multiplyScalar(S);
 const A=V().crossVectors(B,axis).normalize().multiplyScalar(S);
 f.grid(54,51,(u,v)=>{
   const t=u*tau,k=min(9,Math.floor(10*v)),l=path[k].clone().lerp(path[k+1],v*10-k);
   const [w,r]=profile(cuts,v);
   const pleat=sin(7*t+2.7*v)+.47*sin(13*t-4*v)+.32*cos(5*t+v);
   const fold=cos(23*v+sin(t*4)*1.31+t*2);
   const tuck=clamp((v-.06)*4),sag=clamp(-cos(t))*w*.38*tuck;
   const wrinkles=(pleat*.082+.055*fold)*tuck;
   l.addScaledVector(A,cos(t)*w*(1+wrinkles)-sag).addScaledVector(B,sin(t)*r*(1+wrinkles));
   l.addScaledVector(axis,3*tuck*pleat+3.5*fold);
   const n=A.clone().multiplyScalar(cos(t)).addScaledVector(B,sin(t)).addScaledVector(axis,.31*fold).normalize();
   const inner=.33+.67*clamp((v-.15)*12);
   const border=1+.23*bell((v-.239)*104)-.29*bell((v-.31)*67);
   const color=lit([34,31,36],n,6,(.98+.16*pleat+.19*fold+.16*noise(l.x,l.y))*inner*border);
   f.add(l,color)
 });
 marks.end=first();
 return marks
}
export function makeGrip(){
 const f=new Forge();
 strand(f,[V(0,78,0),V(),V(0,-124,0),V(0,-185,0),V(-8,-256,6),V(12,-335,26),V(16,-485,36)],16,8,10);
 const hands=[hand(f,1),hand(f,-1)];
 const mesh=f.finish('綱と両手');mesh.position.copy(origin);mesh.quaternion.copy(gripQ);
 mesh.userData.hands=hands;
 // Bind only wrist and sleeve vertices. Never change the grasp or the angle
 // of a finger when moving an elbow down towards the player.
 const pos=mesh.geometry.attributes.position.setUsage(DynamicDrawUsage);
 const joints=[];
 for(const {side:s,start,palmEnd,center:h,sleeve,end} of hands){
   const x0=59*s,y0=h-13,z0=22;
   for(let i=start;i<end;i++){
     if(i>=palmEnd&&i<sleeve)continue;
     const x=pos.getX(i)-x0,y=pos.getY(i)-y0,z=pos.getZ(i)-z0;
     const w=i>=sleeve?1:clamp((x*s+z*.48)/45);
     if(w>0)joints.push({i,s,x,y,z,x0,y0,z0,w})
   }
 }
 let previous=-1;
 mesh.flex=t=>{
   if(t===previous)return;
   previous=t;
   for(const {i,s,x,y,z,x0,y0,z0,w} of joints){
     const a=(s===1?-.24:.66)*t*w,c=cos(a),d=sin(a);
     pos.setXYZ(i,x0+c*x-d*y,y0+d*x+c*y,z0+z+abs(x)*.23*t*w)
   }
   pos.needsUpdate=true
 };
 return mesh
}
