// Millimetres. Each batch is indexed once, with material and light sampled on its surface.
// No images, UVs, raster maps or external environment maps.
import * as T from '../lib/three.module.min.js';
export const tau=2*Math.PI,{sin,cos,abs,pow,sqrt,exp,min,max,floor,atan2,hypot}=Math;
export const V=(...a)=>new T.Vector3(...a), up=V(0,1,0), forward=V(0,0,1);
export function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296}
export const clamp=(x,b=1)=>min(b,max(0,x)),mix=(a,b,f)=>a+(b-a)*f;
export const tint=(rgb,k)=>[rgb[0]*k,rgb[1]*k,rgb[2]*k];
export const blend=(a,b,f)=>[mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f)];
const hash=(a,b)=>{let n=Math.imul(a,0x4103ab)^Math.imul(b,0x7eb22f);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>15))>>>0)/4294967295}
export function noise(x,y){
 let i=floor(x),j=floor(y),u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
 return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}
export function grain(a,b){return noise(a,b)*.53+noise(3*a,3*b)*.29+noise(9*a,9*b)*.18}
export const lit=(base,n,shine=0,k=1)=>{
 let l=n.x*-.807+n.y*.5+n.z*.315, r=n.x*.86+n.y*.35+n.z*.369;
 let fill=.39+.155*n.y+.135*n.z, fire=max(0,l+.06), moon=max(0,r);
 let h=shine*pow(max(0,n.x*-.53+n.y*.34+n.z*.777),20);
 let c=shine*pow(max(0,n.x*.57+n.y*.28+n.z*.772),29);
 return [k*(base[0]*(fill+fire*.86+moon*.18)+h+c*.44),
 k*(base[1]*(fill+fire*.66+moon*.32)+h*.84+c*.72),k*(base[2]*(fill*1.15+fire*.46+moon*.56)+h*.54+c)]
}
export const pulse={value:0};
export function surfaceMaterial(name=''){
 const materialKind=name==='梵鐘'?1:name==='撞木'?2:name==='綱と両手'?3:name==='雪の鐘楼'?4:5;
 return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{pulse,gap:{value:1095},kind:{value:materialKind}},vertexShader:`
 attribute vec3 color;
 varying vec3 shade;
 varying vec3 pos;
 varying vec3 loc;
 void main(){
   shade=color; loc=position;
   vec4 wp=modelMatrix*vec4(position,1.0);
   pos=wp.xyz;
   gl_Position=projectionMatrix*viewMatrix*wp;
 }`,
 fragmentShader:`
 varying vec3 shade;
 varying vec3 pos;
 varying vec3 loc;
 uniform float pulse;
 uniform float gap;
 uniform int kind;
 float random3(vec3 v){
  v=fract(v*vec3(.1031,.11369,.13787));v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
 }
 void main(){
   vec3 C=shade;
   float g=random3(floor(loc*1.71))-.5;
   float d=length(pos-vec3(0.,393.,535.));
   float aged=1.-smoothstep(535.,580.,length(pos.xz));
   g*=.061+.14*aged;
   C*=1.+g;
   if(kind==1){
     // Two scales of pits and green verdigris on the cast surface.
     float speck=random3(floor(loc*.54));
     float wear=random3(floor(loc*.202+speck*.37));
     float seam=sin(atan(loc.z,loc.x)*167.+sin(loc.y*.011));
     C*=.93+.25*speck-.12*wear-.055*pow(max(seam,0.),11.);
     C+=vec3(.002,.026,.021)*smoothstep(.38,.8,wear)*smoothstep(.24,.8,speck);
     if(loc.y>84.&&loc.y<160.){
        float f=atan(loc.z,loc.x)*48.;
        float relief=abs(loc.y-121.-23.*sin(f));
        C*=.78+.42*smoothstep(2.,5.,relief)-.17*smoothstep(6.,11.,relief);
     }
     C+=smoothstep(.958,1.,speck)*.07*vec3(.47,.89,.63);
     vec2 rel=loc.xy-vec2(0.,393.);
     float boss=length(rel);
     if(loc.z>0.&&loc.y<700.){
       float shadow=length(rel-vec2(53.,-32.));
       C*=1.-.45*exp(-max(0.,shadow-118.)*.025)*smoothstep(131.,163.,boss);
     }
   }else if(kind==2){
     float rho=length(loc.xy);
     float turn=atan(loc.y,loc.x);
     float saw=rho+.79*sin(7.*turn+rho*.024)+.47*sin(loc.y*.32+loc.x*.21)+.17*g;
     float split=smoothstep(.08,.55,cos(4.251*saw+.033*saw*sin(turn*9.)));
     float check=smoothstep(.74,1.,sin(267.*turn+.013*loc.z+sin(turn*25.+.007*loc.z)*3.));
     if(rho<92.){
       C*=.68+.32*split+.12*random3(floor(loc*1.6));
       C*=.64+.36*smoothstep(17.,49.,length(loc.xy+vec2(0.,18.)));
     }else if(rho<96.){
       vec2 knot=vec2((turn-2.36)*103.,(loc.z-1250.)*.24);
       float kd=length(knot);
       float flow=turn*89.+.003*loc.z+1.8*sin(21.*turn+.004*loc.z)+5.*exp(-.001*kd*kd);
       C*=.96+.088*sin(flow)+.056*sin(flow*3.24)+.074*sin(flow*5.78)-.18*check;
       C*=1.-exp(-.0023*kd*kd)*(.31+.32*sin(kd*1.46));
     }else C*=.89+.11*sin(turn*222.+loc.z*1.46)+.1*check;
   }else if(kind==3){
     if(abs(loc.x)>54.&&C.r<.27){
       float hem=sin(.049*loc.y+.033*abs(loc.x)+sin(loc.z*.049));
       float yarn=sin((loc.y+loc.z)*3.24)*cos(loc.x*3.3+loc.y*.53);
       C*=.94+.092*hem+.074*yarn+.076*g;
     }else if(length(loc.xz)<17.){
       C*=.92+.11*sin(atan(loc.x,loc.z)*44.+loc.y*2.4);
     }else{
       // Use local distances so a crease follows the hand and not the camera.
       float side=loc.y < -63.? -1.:1.;
       float x=side*loc.x-loc.z*(side>0.?.083:.164);
       float y=loc.y+(side>0.?0.:125.);
       float front=smoothstep(14.,25.,loc.z);
       float arc=sin(.319*y+.07*x);
       float joint=exp(-abs(x+18.+1.7*arc)*.163)+.51*exp(-abs(x-8.-1.4*arc)*.31);
       float fold=cos(2.85*x+.93*sin(.55*y)+arc*1.4+.76*cos(.41*loc.z)+.45*side);
       float trim=front*(1.-smoothstep(37.,42.,loc.z));
       C*=1.-trim*joint*pow(max(0.,fold),6.)*.16;
       float tendon=cos(1.66*x+.019*y*y+.91*sin(.26*y)+.62*sin(.35*loc.z));
       float wrist=exp(-abs(x-65.)*.084);
       C*=1.-.17*wrist*pow(max(0.,tendon),8.);
       C+=vec3(.008,.009,.009)*smoothstep(.25,.65,C.r);
     }
   }else if(kind==4){
     if(C.r>1.24*C.b&&C.r<.72){
       bool floorboard=abs(pos.y+1095.)<3.;
       float cut=floorboard?pos.z:pos.x+pos.z;
       float timber=sin(cut*.32+1.71*sin(pos.y*.009+(pos.x-pos.z)*.023)+sin(cut*.093)*1.3);
       C*=.87+.09*timber+.19*random3(floor(vec3(pos.x*.49,pos.y*.022,pos.z*.36)));
       if(floorboard){
         float rough=random3(floor(vec3(pos.x*.179,pos.z*.39,pos.z*.049)));
         float path=(abs(pos.x)-475.+51.*sin(pos.z*.01))/(143.+109.*rough);
         float wet=(.09+.36*rough*rough)*exp(-path*path);
         C+=wet*vec3(.98,.64,.27);
         C+=vec3(.081,.067,.066)*smoothstep(.91,1.,timber)*rough;
         C*=1.-.31*exp(-abs(pos.x)*.005);
         // Penumbra shrinks towards the lip as it approaches the planks.
         float dR=length(pos.xz);
         float nearFloor=1.-smoothstep(0.,1095.,gap);
         float under=1.-smoothstep(487.,568.+gap*.33,dR);
         C*=1.-under*mix(.07,.89,nearFloor);
         float ringLight=exp(-abs(dR-542.)*.018);
         C+=vec3(.51,.204,.032)*pulse*ringLight*nearFloor;
       }else{
         float beam=length(vec2(abs(pos.x)-528.,pos.y-803.));
         C+=vec3(.35,.125,.015)*exp(-beam*.0021)*(.72+.26*timber);
       }
     }
     if(pos.z< -8300.&&C.b>C.r*1.2){
       float haze=sin(pos.x*.003+pos.y*.008)*sin(pos.y*.004+sin(pos.x*.001));
       C*=.97+.064*haze+.07*random3(floor(pos*.01));
     }
   }else{
     C*=.92+.12*sin(1.38*loc.x-.72*loc.y+.64*loc.z+2.*sin(loc.y*.18));
   }
   C+=pulse*vec3(1.,.52,.128)*exp(-d*.00175)*(.24+C);
   gl_FragColor=vec4(C,1.);
 }`})
}
export class Forge{
 constructor(){this.p=[];this.c=[];this.i=[]}
 add(p,c){
  this.p.push(p.x,p.y,p.z);this.c.push(clamp(c[0],255)/255,clamp(c[1],255)/255,clamp(c[2],255)/255)
 }
 grid(U,W,fn){
  const start=this.p.length/3;
  for(let j=0;j<=W;j++)for(let i=0;i<=U;i++){
   fn(i/U,j/W,i,j);
   if(i&&j){const q=start+j*(U+1)+i;this.i.push(q-U-2,q-U-1,q,q-U-2,q,q-1)}
  }
 }
 tri(a,b,c,col,col2=col,col3=col){const q=this.p.length/3;this.add(a,col);this.add(b,col2);this.add(c,col3);this.i.push(q,q+1,q+2)}
 ball(center,r,mat,U=12,W=7,rot=null){
  let [x,y,z]=typeof r==='number'?[r,r,r]:r;
  this.grid(U,W,(u,v)=>{
   const t=u*tau,a=(v-.5)*Math.PI,s=cos(a),n=V(s*sin(t),sin(a),s*cos(t));
   let p=V(n.x*x,n.y*y,n.z*z);
   n.set(n.x/x,n.y/y,n.z/z).normalize();
   if(rot){p.applyQuaternion(rot);n.applyQuaternion(rot)}
   p.add(center); this.add(p,typeof mat==='function'?mat(n,p,u,v):mat);
  })
 }
 pipe(points,r,mat,sides=10,steps=0,ref=up,twist=0){
  let path=points.map(p=>Array.isArray(p)?V(...p):p), curve=new T.CatmullRomCurve3(path);
  const R=typeof r==='function'?r:()=>r;
  steps=steps||max(path.length-1,4);
  let base=null,L,F,B,A,rad;
  this.grid(sides,steps,(u,v,i,j)=>{
   if(!i){
    L=curve.getPoint(v);F=curve.getTangent(v);
    if(!base)base=abs(ref.dot(F))>.965?forward.clone():ref.clone();
    B=V().crossVectors(F,base).normalize();A=V().crossVectors(B,F).normalize();base=A;
    rad=R(v,j)
   }
   let t=tau*(u+twist*v),a=cos(t),b=sin(t),ra=typeof rad==='number'?rad:rad[0],rb=typeof rad==='number'?rad:rad[1];
   const p=L.clone().addScaledVector(A,a*ra).addScaledVector(B,b*rb);
   const n=A.clone().multiplyScalar(a*rb).addScaledVector(B,b*ra).normalize();
   this.add(p,typeof mat==='function'?mat(n,p,u,v):mat);
  })
 }
 box(x,y,z,w,h,d,mat,U=1,W=1){
  const axes=['x','y','z'],size=[w,h,d];
  for(let i=0;i<3;i++)for(let s of [-1,1]){
   let j=(i+1)%3,k=(i+2)%3,n=V();n[axes[i]]=s;
   this.grid(j===1?W:U,k===1?W:U,(u,v)=>{
    let p=V(x,y,z);p[axes[i]]+=size[i]*s/2;p[axes[j]]+=size[j]*(u-.5);p[axes[k]]+=size[k]*(v-.5);
    this.add(p,typeof mat==='function'?mat(n,p,u,v):mat);
   })
  }
 }
 finish(name){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
  g.setIndex(this.i);g.computeBoundingSphere();
  let o=new T.Mesh(g,surfaceMaterial(name));o.name=name;this.p=this.i=this.c=null;return o
 }
}
export function profile(keys,x){
 let i=1;while(i<keys.length-1&&keys[i][0]<x)i++;
 const [t,a,b]=keys[i-1],[s,c,d]=keys[i];const u=clamp((x-t)/(s-t));
 return b==null?mix(a,c,u):[mix(a,c,u),mix(b,d,u)]
}
export function strand(f,points,r,turns,sides=7){
 let path=new T.CatmullRomCurve3(points.map(p=>p.isVector3?p:V(...p)));
 let l=max(10,Math.ceil(turns*10)), frames=path.computeFrenetFrames(l,false);
 let colors=[[149,99,60],[181,136,86],[168,126,74]];
 for(let m=0;m<3;m++){
  let centers=[];
  for(let i=0;i<=l;i++){
   let t=tau*(m/3+turns*i/l);
   centers.push(path.getPointAt(i/l).addScaledVector(frames.normals[i],r*.464*cos(t)).addScaledVector(frames.binormals[i],r*.464*sin(t)))
  }
  f.pipe(centers,r*.536,(n,p,u,v)=>{
   let fiber=.73+.38*noise(u*21+v*turns*7,v*turns*9);
   return lit(colors[m],n,26,fiber)
  },sides,l)
 }
}
