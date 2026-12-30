import {Forge,V,tau,cos,sin,pow,abs,noise,grain,max,min,hypot,exp,lit,profile,strand,forward,up,tint,clamp,blend,rng} from './forge.js?v=4'
import {Quaternion} from '../lib/three.module.min.js';
import {strikePoint} from './bronze.js?v=4';
import {local} from './hands.js?v=4';
const axis=V(.076,-.108,1).normalize();
export const logQ=new Quaternion().setFromUnitVectors(forward,axis);
const offset=Math.sqrt(59*59*(axis.x*axis.x+axis.y*axis.y)+46*46*axis.z*axis.z)/axis.z;
export const pivot=V(0,393,489+offset);
export function logAt(x,y,z){return V(x,y,z).applyQuaternion(logQ).add(pivot)}
const normal=(a)=>V(sin(a),cos(a),0), rng1=rng(119);
const at=(a,z,r)=>V(r*sin(a),r*cos(a),z);
const split=[.5,1.15,1.8,2.4,3.28,4.82,5.66];
export function makeBeam(){
 const f=new Forge();
 f.grid(156,81,(u,v)=>{
  let a=u*tau,z=v*2100,
  r=profile([[0,84],[15,93],[45,95],[2061,95],[2091,92],[2100,83]],z);
  let warp=sin(a*5+v*14)*.005+sin(a*21+v*9)*.006+v*.014,t=a+warp;
  const eye=(x,y,h)=>hypot((a-x)*7,(z-y)*h);
  const whorl=min(eye(5.6,1250,.009),eye(4.25,1685,.016),eye(.75,780,.014));
  t+=.089*exp(-whorl*whorl)*cos(whorl*2.);
  let line=noise(t*34,z*.003),knot=grain(t*7,z*.008);
  let k=.53+.52*line+.25*knot+.12*sin(174*t);
  k*=1-exp(-whorl*whorl*1.6)*(.52+.28*sin(whorl*14));
  for(let q of split)if(abs(t-q)<.026){k*=.55;r-=1.1}
  if(min(abs(z-1870),abs(z-230))<67)k*=.55;
  let n=normal(a+(.5-line)*.25);
  let c=lit(blend([72,36,21],[161,102,61],knot),n.applyQuaternion(logQ),26,k);
  f.add(at(a,z,r+line-.54),c);
 });
 // Irregular, shallow splits run with the grain and taper into the log.
 for(let j=0;j<64;j++){
  const a=rng1()*tau,z=39+rng1()*1840,len=min(2032-z,72+rng1()*690);
  let px=[];
  for(let k=0;k<11;k++)px.push(at(a+.025*sin(j*3+k*.37)+rng1()*.008,z+len*k*.1,94.84+sin(k*.6+j)*.37));
  f.pipe(px,u=>.18+.77*sin(Math.PI*u),j%4?[58,31,21]:[157,102,49],4,10)
 }
 // Separate hardwood end grain with eccentric growth rings and checks.
 for(let s of [0,1]){
  const Z=s*2100, sign=s?1:-1;
  f.grid(112,s?77:8,(u,v)=>{
   const a=u*tau,r=95*v,z=Z-sign*max(0,r-83)*1.56;
   const p=at(a,z,r),bark=hypot(p.x-5,p.y-3)+sin(a*6)*r*.012+noise(p.x*.04,p.y*.04);
   const b=.87-.25*pow(abs(sin(bark*1.46)),8)+.29*noise(p.x*1.7,p.y);
   const n=normal(a).multiplyScalar(clamp((r-82)/10)).add(V(0,0,sign)).normalize().applyQuaternion(logQ);
   f.add(p,lit([114,71,43],n,22,b*(.85+.11*cos(a))))
  });
  if(s)for(let i=0;i<11;i++){
   let t=i<split.length?split[i]:rng1()*tau,z=2099.88,w=i<split.length?.88:.28;
   let path=[],start=i<2?10:28+rng1()*48;
   for(let j=0;j<=10;j++){const r=start+(84-start)*j/10;path.push(at(t+(rng1()-.5)*.029,r<=83?z:2099,r))}
   f.pipe(path,u=>.15+w*u,[44,21,13],4,11)
  }
 }
 for(let z of [230,1870]){
  // Turns of three-strand coir wrapped over the sling.
  for(let j=0;j<4;j++){
   let path=[];
   for(let i=0;i<=36;i++)path.push(at(i*tau/36,z+(j-1.5)*24+sin(i*tau/36+j)*1.75,104.5));
   strand(f,path,13.5,8,6)
  }
 }
 const mesh=f.finish('撞木');mesh.position.copy(pivot);mesh.quaternion.copy(logQ);return mesh
}
export function makeKnot(){
 const f=new Forge();
 const a=logAt(0,-19,2100),entry=local(0,78,0);
 const way=[a,a.clone().add(V(-5,4,42)),a.clone().add(V(-40,38,139)),entry.clone().add(V(10,29,-32)),entry.clone().add(V(5,18,-5)),entry];
 strand(f,way,16,3.48,9);
 // A short whipping binds the bend and the straight part of the pull rope.
 const collar=[];
 for(let i=0;i<=105;i++){
   const t=i/105,a=t*tau*5.65;
   collar.push(local(16*cos(a),64+26*t,16*sin(a)-2*t*t))
 }
 f.pipe(collar,2.59,(n,l,u,v)=>lit([165,112,60],n,19,.92+.12*cos(u*tau*7+v*76)),7,105);
 const dark=(n)=>lit([84,47,25],n,12);
 f.ball(a,[34,33,9],dark,20,9);
 for(let j=0;j<2;j++){
  const path=[];for(let i=0;i<=24;i++){
   let t=i*tau/24;path.push(a.clone().add(V(19*cos(t)-j*1.4,19*sin(t),11+j*15+cos(t)*3)))
  }
  strand(f,path,9,2.3,7)
 }
 return f.finish('引綱の結び目')
}
export const anchorY=1810;
export function slings(){
 let out=[];
 for(let z of [230,1870])for(let s of [-1,1]){
  const f=new Forge(),b=logAt(s*27+35,90,z),end=z===230?V(1006+s*38,anchorY,515-s*17):V(776+s*49,anchorY,2431-s*20);
  const ray=end.clone().sub(b);
  strand(f,[V(),ray.clone().multiplyScalar(.5),ray],14,19,7);
  const mesh=f.finish('吊り綱');mesh.position.copy(b);
  out.push({mesh,b,end,ray})
 }
 return out
}
