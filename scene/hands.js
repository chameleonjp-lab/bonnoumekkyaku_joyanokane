import {Forge,V,tau,cos,sin,pow,abs,noise,grain,max,min,hypot,exp,lit,profile,strand,forward,up,tint,clamp,blend} from './forge.js'
import {Quaternion} from '../lib/three.module.min.js';
// Hand space: the y axis is the core of the 32 mm rope. Right grip is above left.
const qaxis=V(.224,.965,-.147).normalize();
export const origin=V(51,92,2890), gripQ=new Quaternion().setFromUnitVectors(up,qaxis);
export const local=(x,y,z)=>V(x,y,z).applyQuaternion(gripQ).add(origin);
function hand(f,S){
 const h=S===1?0:-125; const start=f.p.length;
 const p=(x,y,z)=>V(S*x,h+y,z);
 const skin=(n,l,k=1,red=0)=>{
   const fine=noise(l.x*1.6,l.y*.85+l.z)*.072+noise(l.z*.19,l.y*.24)*.05;
   const m=S===-1?V(n.x,n.y,-n.z):n;
   const color=lit([174+red,111-red*.3,76-red*.5],m,22,k*(.922+fine));
   const cavity=clamp((33-abs(l.x))/20)*clamp((24-abs(l.z))/7);
   for(let i=0;i<3;i++)color[i]*=1-.21*cavity;
   const a=max(0,-n.x)*.33;
   const sameness=clamp((l.x*S-14)/21)*clamp((110-l.x*S)/39)*.49;
   const dim=clamp((l.y-h+45)/82);
   const target=[142+44*dim,78+37*dim,49+30*dim];
   for(let j=0;j<3;j++)color[j]=color[j]*(1-sameness)+target[j]*sameness;
   return [color[0]+a*32+9,color[1]+a*28+3,color[2]+a*12+2]
 };

 function nail(center,sizes,rot=0){
  f.ball(center,sizes,(n,l,u,v)=>skin(n,l,1.07, -9).map((c,i)=>c+[0,7,19][i]),12,7,new Quaternion().setFromAxisAngle(forward,rot*S))
 }
 // Wrist, thenar and metacarpals form one continuous volume.
 let path=[p(292,-120,186),p(170,-62,104),p(108,-29,60),p(75,-14,33),p(51,-6,12),p(34,-1,-6),p(17,0,-20),p(-1,1,-26),p(-17,1,-21),p(-24,1,-16)];
 let radii=[[0,47,42],[.27,34,31],[.39,30,23],[.465,30,24],[.5,33,24],[.58,38,22],[.67,43,18],[.79,42,13],[.9,39,12],[.96,34,11],[1,24,.6]];
 f.pipe(path,v=>profile(radii,v),(n,l,u,v)=>{
    let w=(v-.44)*95;
    let tendon=pow(max(0,sin(u*tau*8+w*.07)),5)*exp(-w*w/62);
    let wrinkle=pow(max(0,cos(w*1.95+sin(8*u))),21)*exp(-w*w/33);
    let k=(.99+.09*tendon-.24*wrinkle)*(.65+.35*clamp((v-.22)*6));
    const d=l.y-h;
    const wave=cos((d+2+4*v+.12*(l.x*S-7)*sin(d*.081))*.32);
    const dorsal=clamp(-n.z*1.62)*clamp((v-.48)*5);
    const ridge=exp(-pow((v-.88)/.066,2));
    const veins=exp(-pow((d+7-12*sin(v*8))*.34,2))+.7*exp(-pow((d-14+9*cos(v*16))*.5,2));
    const relief=(.51+.55*wave+ridge*(2.2+2.21*wave)+1.39*veins)*dorsal;
    k+=.106*veins*dorsal-.13*ridge*(1-wave)*dorsal;
    const folds=exp(-pow((v-.857)/.079,2))*pow(max(0,cos(197*v+sin(d*.35)*1.27)),10);
    l.addScaledVector(n,-.42*folds);k-=.19*folds*dorsal;
    l.addScaledVector(n,relief);
    n.y+=.26*sin((d+2+4*v)*.32)*dorsal;n.normalize();
    return skin(n,l,k*(1+.075*wave*dorsal))
 },46,103);
 // Asymmetrical proximal, middle and terminal phalanges, flexion folds and nail plates.
 for(let j=0;j<4;j++){
   const y=[30.6,10.1,-10.8,-29.3][j],r=[11.21,11.9,11.06,9.65][j],e=[19,23,20,9][j],rise=[-2,-2,.8,4][j];
   const nodes=[p(-11,y,-22),p(-22,y+.4,-16),p(-27+(j===3?1:0),y-.7,-4),p(-26+j*.81,y-.7+j*.44,11-j),
    p(-17,y+.2,22),p(-5,y+.4,25.3-.56*j),p(8,y+rise,26),p(e-2,y+rise,21.5),p(e+3,y+rise,16.3),p(e+4,y+rise,13)];
   f.pipe(nodes,v=>{
     let g=profile([[0,.6],[.17,1.015],[.32,.99],[.398,1.065],[.43,1.055],[.51,.95],[.56,.99],[.73,.91],[.8,.94],[.89,.81],[.955,.6],[1,.01]],v);
     return [r*g,r*g*1.04]
   },(n,l,u,v)=>{
     let wr=0;
     for(let q of [.275,.431,.453,.684,.701])wr+=exp(-pow((v-q+.013*sin(u*tau))/.009,2));
     const seam=clamp((abs(n.y)-.45)*1.6);
     const flatten=clamp((n.z-.45)*3);
     l.addScaledVector(n,-.61*wr-.43*seam-.8*flatten);
     let occl=1-.33*seam-.31*wr-.112*clamp((v-.66)*5);
     occl-=.13*clamp((l.z-21)/13)*clamp((l.x*S+26)/39);
     if(j===0)occl-=.19*clamp((l.x*S+16)/26);
     return skin(n,l,occl,6)
   },21,63);
   f.ball(p(-23,y,-11),[12,r,r*.99],(n,l)=>skin(n,l,.99,4),12,7);
   nail(p(e-4.7,y+rise,31.36-j*.39),[6.15,5.3,1.2],-.18);
   // Follow the bending surface with fine paired lines along each knuckle.
   for(let k=-1;k<=1;k++){
     const points=[];
     for(let i=-4;i<=4;i++){
       const h=i*.162;
       points.push(p(-18.3+k*1.8+1.51*h*h+.25*sin(2*i+j),y+.27+h*r,21.4+r*(.99-.6*h*h)+k*1.23))
     }
     f.pipe(points,u=>.12+.21*sin(Math.PI*u),[113,63,39],4,8)
   }
 }
 // Opposing thumb crosses the index finger; the pad rests on the curled fingers.
 const thumb=[p(57,-5,4),p(43,7,8),p(34,20,15),p(30,31,25),p(22,34.4,34),p(13,30,37),p(4,25,38),p(-2,23.5,36)];
 const tr=[[0,10,7],[.2,18,19],[.37,18,18],[.52,14,13],[.7,13.3,12.2],[.85,12,11],[.93,9,7],[1,.3,.3]];
 f.pipe(thumb,v=>profile(tr,v),(n,l,u,v)=>{
    const fold=pow(max(0,cos((v-.69)*128+sin(12*u))),7)*exp(-pow((v-.69)*21,2));
    return skin(n,l,.99-.17*fold-.11*max(0,-n.y),5)
 },20,42,forward);
 nail(p(9,28.25,48.29),[8.2,7.4,2.13],.53);
 for(let k=0;k<3;k++){
  let pts=[];
  for(let j=-4;j<=4;j++)pts.push(p(15+k*1.86-j*.78+.041*j*j,31+j*1.43,48.6-j*j*.095-k*.68));
  f.pipe(pts,u=>.1+.28*sin(Math.PI*u),[118,67,43],4,8)
 }
 const robe=(n,l,u,v)=>{
   let k=.71+.28*sin(48*u+v*4)+.15*noise(l.x*.72,l.y*.68);
   return lit([36,31,35],n,7,.6+k*.5)
 }
 // Hollow cuff, inside edge and flaring pleated sleeve.
 const sleeve=[p(91,-20,47),p(96,-22,50),p(112,-30,62),p(169,-57,107),p(244,-97,170),p(392,-170,268),p(610,-399,340)];
 f.pipe(sleeve,v=>profile([[0,31,26],[.12,63,59],[.18,66,61],[.24,61,57],[.38,75,65],[.49,72,69],[.8,121,102],[1,152,117]],v),robe,52,33);
 let last;
 f.grid(58,26,(u,v)=>{
   const a=u*tau,t=97+v*330,r=59+55*v+sin(t*.064+cos(a*3)*2)*5+sin(a*13+2*v)*8*v+cos(6*a-v*2)*4;
   const n=V(S*(.46*cos(a)-.46*sin(a)),cos(a),sin(a)).normalize();
   let pt=p(t+cos(a)*19-sin(a)*39,-22-190*v+cos(a)*r*.91-max(0,-cos(a))*r*.45,52+v*252+sin(a)*r*.84);
   f.add(pt,robe(n,pt,u,v));last=pt
 })
 const turn=S===1?-.13:.24;
 for(let i=start;i<f.p.length;i+=3){
   const x=f.p[i],w=clamp((x*S-46)/100);
   const z=f.p[i+2]*S*(1-w*.82)+w*9;
   const a=turn*clamp(1.18-(x*S+z*.2)/129);
   f.p[i]=x*cos(a)+z*sin(a);f.p[i+2]=z*cos(a)-x*sin(a);f.p[i+1]+=S<0?clamp((x*S-46)/127)*22:0
 }
}
export function makeGrip(){
 const f=new Forge();
 strand(f,[V(0,78,0),V(),V(0,-124,0),V(0,-185,0),V(-8,-256,6),V(12,-335,26)],16,5.8,9);
 hand(f,1);hand(f,-1);
 const mesh=f.finish('綱と両手');mesh.position.copy(origin);mesh.quaternion.copy(gripQ);return mesh
}
