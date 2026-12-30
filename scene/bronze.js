import {Forge,V,tau,sin,cos,exp,min,max,abs,hypot,pow,noise,grain,lit,tint,clamp,blend,profile,forward,up} from './forge.js?v=7';
import {Quaternion} from '../lib/three.module.min.js';
export const strikePoint=V(0,393,535);
const shape=[[0,508],[5,517],[11,520],[22,519],[56,498],[66,485],[75,481],[105,478],[140,473],[280,464],[425,455],[760,438],[884,428],[908,425],[972,407],[1030,382],[1080,351],[1130,307],[1178,250],[1225,178],[1260,148],[1292,126],[1300,104]];
const R=y=>profile(shape,y),ring=(a,y,r)=>V(r*sin(a),y,r*cos(a));
const brass=[147,110,65],aged=[89,77,55],edge=[183,135,76];
const alloy=(n,p,b,k=1,shine=1)=>{
 let x=p.x+p.z*.41,y=p.y+p.z*.29;
 let d=grain(x*.016,y*.019),e=noise(x*.127,y*.14),corrode=clamp((d+e*.28-.72)*3.65);
 let c=blend(b,[49,85,73],corrode);
 let gold=lit(c,n,117*shine*(1-corrode),k*(.69+.45*e+.25*(noise(x*.49,y*.5)-.5)));
 let side=pow(max(0,-n.x),4),cold=pow(max(0,n.x),4),f=clamp(1.17-p.y/2100);
 let h=pow(max(0,n.z*.55-n.x*.83),32), hh=pow(max(0,n.z*.63+n.x*.77),26);
 return [gold[0]+f*(138*side+24*cold+75*h+8*hh)*k,
 gold[1]+f*(78*side+51*cold+38*h+27*hh)*k,gold[2]+f*(21*side+82*cold+7*h+40*hh)*k]
}
const trim=(n,p)=>alloy(n,p,brass),bright=(n,p)=>alloy(n,p,edge),shade=(n,p)=>alloy(n,p,aged,.74);
function rounded(f,y,rad,a,b,mat,U=114){
 f.grid(U,9,(u,v)=>{
  let t=u*tau,d=v*tau,p=ring(t,y+b*sin(d),rad+a*cos(d));
  f.add(p,mat(ring(t,sin(d)*a,cos(d)*b).normalize(),p))
 })
}
function lotus(f,side){
 const at=(x,y,z)=>V(x,393+y,z*side);
 f.ball(at(0,0,459),[163,163,29],shade,52,12);
 for(let [r,z,t] of [[154,469,5],[144,474,3],[62,500,6]]){
  let p=Array.from({length:53},(_,i)=>at(sin(i*tau/52)*r,cos(i*tau/52)*r,z));
  f.pipe(p,t,trim,7,52,forward)
 }
 for(let i=0;i<12;i++){
  const a=(i+.5)*tau/12;
  f.ball(at(122*sin(a),122*cos(a),477),[13,22,8],shade,9,6,new Quaternion().setFromAxisAngle(forward,-a));
  f.pipe([at(109*sin(a),109*cos(a),484),at(123*sin(a),123*cos(a),486),at(141*sin(a),141*cos(a),481)],u=>2.3-u*1.9,bright,5);
  let t=i*tau/12,nx=sin(t),ny=cos(t),quaternion=new Quaternion().setFromAxisAngle(forward,-t);
  f.ball(at(94*nx,94*ny,482),[24,45,11],trim,14,10,quaternion);
  for(let s of [-1,1]){
   const points=[];
   for(let j=0;j<=12;j++){
    let h=j/12,d=50+h*89,w=s*(24*pow(sin(h*Math.PI),.84)+5*(1-h));
    points.push(at(d*nx+w*ny,d*ny-w*nx,488+6*sin(h*Math.PI)));
   }
   f.pipe(points,2.65,bright,5,12,forward)
  }
  f.pipe([at(62*nx,62*ny,501),at(91*nx,91*ny,496),at(129*nx,129*ny,490)],u=>3*(1-u)+.4,bright,5)
 }
 f.ball(at(0,0,489),[59,59,46],(n,p)=>alloy(n,p,[168,123,66],.93,1.35),36,22)
}
function handle(f,s){
 let at=(x,y,z=0)=>V(s*x,y,z);
 let arc=[at(100,1274),at(155,1319),at(169,1374),at(142,1431),at(88,1472),at(46,1476),at(16,1467)];
 f.pipe(arc,t=>profile([[0,60],[.2,52],[.53,41],[.76,37],[1,22]],t),trim,17,30,forward);
 for(let i=0;i<7;i++){
  let d=i/6,x=175+31*sin(d*3.2)-34*d,y=1320+134*d;
  f.pipe([at(x-30,y-17),at(x-10,y),at(x+9,y+13),at(x+19,y+31)],u=>18*(1-u)+.4,trim,8);
  for(let z of [-1,1])f.pipe([at(x-50,y+27,32*z),at(x-20,y+7,40*z),at(x,y+7,21*z)],4,bright,6)
 }
 // Cast scales follow the spine. Leave a dark recess below each cusp.
 for(let j=0;j<9;j++){
   const t=j/8,b=.17+t*1.34,x=66+105*cos(b),y=1340+130*sin(b);
   for(let z of [-1,1])for(let k=-1;k<=1;k++){
    const X=x+17*k*cos(b),Y=y+17*k*sin(b),Z=(46-4*abs(k)-9*t)*z;
    const l=[at(X-11*cos(b),Y-11*sin(b),Z-3*z),at(X+9*sin(b),Y-9*cos(b),Z),at(X+11*cos(b),Y+11*sin(b),Z-3*z)];
    f.pipe(l,4,shade,5);f.pipe(l.map(p=>p.clone().add(V(0,2,1.6*z))),2.3,bright,4);
   }
 }
 f.ball(at(77,1482),[48,42,45],trim);
 f.ball(at(36,1480),[30,21,33],bright);
 f.ball(at(43,1445),[37,10,29],trim);
 for(let z of [-1,1]){
  f.pipe([at(84,1503,18*z),at(137,1533,26*z),at(164,1521,27*z),at(202,1539,17*z)],t=>15*(1-t)+.5,bright,8);
  f.pipe([at(16,1486,25*z),at(34,1481,42*z),at(80,1453,55*z),at(102,1441,66*z),at(84,1434,63*z)],u=>4.9*(1-u)+.75,bright,6,20);
  for(let j=0;j<4;j++){
   const a=55+j*13;
   f.pipe([at(a,1460,25*z),at(a+23,1467,44*z),at(a+40,1482,28*z)],u=>1.2+6*(1-u),trim,6)
  }
  f.ball(at(58,1492,38*z),[15,12,7],shade);
  f.ball(at(56,1492,43*z),[7,7,5],bright,8,5);
  f.ball(at(53,1493,47*z),[3,4,2],shade,7,5);
  f.ball(at(21,1487,22*z),[8,5,6],shade,8,6);
  f.pipe([at(40,1505,30*z),at(71,1512,44*z),at(113,1513,37*z)],u=>9-8*u,bright,6);
  f.pipe([at(26,1468,21*z),at(28,1450,20*z)],u=>6*(1-u),bright,6)
 }
}
export function makeBell(){
 const f=new Forge();
 // Inner lip, hollow shell, patina interrupted by polished casting seams.
 f.grid(104,12,(u,v)=>{
   const t=u*tau,y=v*950;
   f.add(ring(t,y,R(y)-61),[15+8*cos(t),14,13])
 });
 f.grid(104,1,(u,v)=>f.add(ring(u*tau,0,R(0)-61*v),tint(brass,.2)));
 let bands=[68,83,166,356,430,449,867,889,1146,1162,1234,1286];
 f.grid(195,156,(u,v)=>{
  const a=u*tau,y=1300*v,p=ring(a,y,R(y)),slope=(R(y-3)-R(y+3))/6;
  let n=ring(a,slope,1).normalize();
  let ao=1;
  for(let h of bands)if(abs(y-h)<30)ao*=.55+.45*clamp(abs(y-h)/24);
  if(y>878&&y<1160)ao*=.83;
  let h=hypot(p.x,y-393);if(h<196)ao*=.47+.53*clamp((h-146)/38);
  const f1=grain(p.x*.036+p.z*.023,y*.034);
  let b=blend([31,35,33],[83,77,59],f1);
  if(y<65)b=blend(aged,brass,clamp((70-y)/54));
  f.add(p,alloy(n,p,b,ao,.31))
 });
 for(let y of bands)rounded(f,y,R(y),y===68?5:8,y===166||y===430||y===867?10:5,trim);
 rounded(f,11,514,6,7,bright);rounded(f,1300,91,36,7,trim);
 f.ball(V(0,1290,0),[114,10,114],trim,32);
 for(let i=0;i<8;i++){
   let a=tau*i/8;
   for(let j of [-1,1]){
    const pts=[];
    for(let y of [77,166,356,449,...(i%2?[760,862,886,943,1013,1071,1138]:[])]){
     pts.push(ring(a+j*26/R(y),y,R(y)+1))
    }
    f.pipe(pts,6,trim,6,pts.length*2,forward);
   }
 }
 // A continuous pierced scroll and leaves, in relief on the lower frieze.
 for(let j=0;j<48;j++){
   const start=tau*j/48;
   const vine=(u,h,d=2)=>ring(start+u*tau/48,h,R(h)+d);
   let scroll=[];
   for(let i=0;i<=10;i++)scroll.push(vine(i/10,121+17*sin(i*tau/10)));
   f.pipe(scroll,2.35,trim,4,10,forward);
   for(let side of [0,1]){
     const t=side?.5:0,s=side?1:-1;
     f.pipe([vine(t+.035,121,1),vine(t+.16,121+12*s),vine(t+.29,121+18*s,3),vine(t+.43,121+15*s,1)],a=>.55+5.2*sin(a*3.14),bright,5,5);
   }
 }
 // 108 individually raised cast bosses in four bands of 27.
 for(let j=0;j<4;j++)for(let k=0;k<27;k++){
   let a=tau*(k+.5)/27,y=[931,992,1050,1101][j],center=ring(a,y,R(y));
   let q=new Quaternion().setFromUnitVectors(forward,ring(a,(R(y-2)-R(y+2))/4,1).normalize());
   f.ball(center,[24,24,11],shade,9,5,q);
   f.ball(center.addScaledVector(ring(a,.36,1),6),[20,20,24],(n,p)=>alloy(n,p,[123,94,62]),10,7,q);
 }
 for(let i=0;i<52;i++){
  let a=tau*i/52;
  if(abs(sin(a))>.36)f.ball(ring(a,393,R(393)+1),[18,18,18],trim,9,6)
 }
 for(let i=0;i<20;i++){
  let a=i*tau/20;f.ball(ring(a,1226,179),[29,50,15],trim,10,7,new Quaternion().setFromAxisAngle(up,a).multiply(new Quaternion().setFromAxisAngle(V(1,0,0),-.87)));
 }
 for(let s of [-1,1]){lotus(f,s);handle(f,s)}
 return f.finish('梵鐘')
}
