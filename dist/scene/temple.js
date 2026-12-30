import {Forge,V,tau,cos,sin,pow,abs,noise,grain,max,min,hypot,exp,lit,profile,strand,forward,up,tint,clamp,blend,rng} from './forge.js'
export const lamps=[V(-544,783,544),V(573,875,215)];
export const moon=V(-4350,2210,-30500);
const R=rng(8375),gold=[211,147,62],iron=[46,34,30],snow=[126,154,190];
const wood=(n,p)=>{
 let x=p.x+p.z*.62,y=p.y;
 let q=grain(x*.062,y*.0025)+noise(x*.69,y*.009)*.24;
 let a=clamp(1.43-p.distanceTo(lamps[0])/1720)+.89*clamp(1.42-p.distanceTo(lamps[1])/1670);
 return lit(blend([47,23,16],[151,81,42],q*q),n,19,.45+a*.72)
}
function surround(f){
 // Close the panorama behind the timber frame even from the reverse direction.
 f.grid(136,13,(u,v)=>{
  const a=u*tau,y=v*41000-18500;
  const col=blend([40,61,96],[4,9,24],clamp(y/12000));
  f.add(V(38300*cos(a),y,38300*sin(a)),tint(col,.63+.36*grain(u*55,v*27)))
 });
 for(let k=0;k<3;k++){
  const radius=23600-4900*k;
  f.grid(440,6,(u,v)=>{
   const t=u*tau, ridge=grain(39*sin(t),39*cos(t)+k*52);
   const h=(ridge-.34)*4270-930*k-2100*clamp((-cos(t)-.4)*2);
   const r=radius-4700*v+noise(u*129,v*17)*1250;
   const color=blend([25-6*k,44-12*k,77-18*k],snow,noise(u*170+v,v*2)*max(0,.7-2*v));
   f.add(V(r*sin(t),h-v*12500,r*cos(t)),color)
  })
 }
 for(let j=0;j<63;j++){
  let a=.38+j/63*(tau-.76),d=8100+R()*2200;
  spruce(f,d*sin(a),-2450,-d*cos(a),1460+R()*1990,.45+R()*.24)
 }
 for(let s of [-1,1]){
  for(let j=0;j<7;j++){
    const z=-2170+j*671;
    f.box(2340*s,-725,z,105,775,103,wood,2,3);
    f.ball(V(2340*s,-327,z),[88,33,92],snow,9,5)
  }
  for(let y of [-448,-775,-990]){
    f.box(2340*s,y,-100,98,77,4500,wood,2,3);
    f.box(2340*s,y+48,-100,105,21,4500,snow)
  }
  for(let along of [true,false]){
   const pos=(w,y,d)=>along?V(w,y,s*d):V(s*d,y,w);
   f.grid(80,13,(u,v)=>{
     const b=abs(2*u-1),d=2820*v,y=2860-801*v-280*sin(v*3)+b**4*225*v;
     f.add(pos((2*u-1)*d,y,d),tint(snow,.56+.18*sin(206*u)))
   });
   for(let j=-24;j<=24;j++){
     let x=117*j,y=2030+225*(j/24)**4;
     const p=pos(x,y,2820);
     f.ball(p,[67,72,69],tint(iron,.73),9,5);
     f.ball(p.clone().add(V(0,54,0)),[79,48,83],snow,8,4)
   }
  }
 }
}
function hills(f){
 f.grid(56,32,(u,v)=>{
  let p=V((u-.5)*86000,v*49000-23500,-32000);
  let d=p.distanceTo(moon)/6100,cloud=grain(u*23,v*74);
  let c=blend([5,10,28],[44,74,120],clamp(1-(v-.42)*3.81));
  f.add(p,tint(blend(c,[123,165,223],.66*exp(-d)),.72+cloud*.49));
 });
 f.ball(moon,441,(n,p)=>blend([177,203,227],[252,255,252],grain(p.x*.006,p.y*.006)+n.y*.3),36,22);
 for(let i=0;i<530;i++){
  let a=V(15500*(R()-.5),R()*15500-1500,-30000),sz=R()*18+2;
  f.tri(a.clone().add(V(-sz,0,0)),a.clone().add(V(sz,sz*.7,0)),a.clone().add(V(0,-sz,0)),tint(snow,.36+R()))
 }
 for(let j=0;j<4;j++){
  let z=-25100+5100*j;
  f.grid(162,14,(u,v)=>{
    let x=28000*(u-.5),h=grain(x*.00041,73*j+19)*4290-1260-475*j;
    let a=V(x,h-9600*v,z+v*2100+900*noise(u*59,v*6));
    let b=blend([40,57,86],[4,10,25],j*.28);
    f.add(a,blend(b,[124,156,197],max(0,.96-v*3)*pow(noise(x*.0034-v*7,v*7),2.2)))
  })
 }
}
function spruce(f,x,y,z,h,brightness){
 const col=tint([12,25,46],brightness),ice=tint(snow,brightness*.8);
 f.box(x,y+.36*h,z,h*.035,.72*h,h*.035,col);
 for(let j=0;j<8;j++){
  let b=y+(.87-j*.106)*h,r=(.031+.017*j)*h;
  for(let m=0;m<9;m++){
   let a=tau*(m+.352*(j%2))/9,t=a+.53;
   const w=r*(.69+.48*R()),bend=R()*.11;
   let root=V(x,b+h*.13,z),tip=V(x+sin(a)*w,b-bend*h,z+cos(a)*w),tip2=V(x+sin(t)*w,b-(bend+.014)*h,z+cos(t)*w);
   let mid=V(x+sin(a+.23)*w*.86,b+h*(.034-bend*.75),z+cos(a+.23)*w*.86);
   if(brightness>.76){
    for(let k=0;k<3;k++){
     const root2=mid.clone().lerp(root,k*.15),l=w*(.28+.2*R());
     let p=root2.clone().add(V(sin(t+k)*l,-l*.79,cos(t+k)*l));
     let q=root2.clone().add(V(sin(t+k+.6)*l,-l*.45,cos(t+k+.6)*l));
     f.tri(root2,p,q,tint(ice,.89),tint(col,1.41),tint(ice,.69));
    }
   }
   f.tri(root,tip,mid,ice,tint(col,1.32),tint(ice,.66));f.tri(root,mid,tip2,tint(ice,.7),tint(ice,.58),col);
   f.tri(mid,tip,tip2,col)
  }
 }
}
function pagoda(f,x,y,z,s){
 const red=[78,38,29],tile=[22,31,56];
 for(let j=0;j<4;j++){
  const w=(790-76*j)*s,base=y+j*434*s;
  f.box(x,base+150*s,z,w,410*s,w,red);
  for(let i=-3;i<=3;i++)
   f.box(x+i*w/8,base+138*s,z+w*.52,w*.084,140*s,16*s,tint([255,190,117],.42+.58*R()))
  for(let a=0;a<4;a++){
   const local=(xx,yy,zz)=>V(x+xx*cos(a*tau/4)+zz*sin(a*tau/4),base+yy*s,z-xx*sin(a*tau/4)+zz*cos(a*tau/4));
   f.grid(14,4,(u,v)=>{
    let edge=abs(u-.5)*2;
    const r=w*(.35+.69*v),p=local((u*2-1)*r,512-295*v+110*pow(v*edge,3),r);
    f.add(p,v> .93?tint(tile,.7):tint(snow,.79-v*.47))
   })
   for(let k=0;k<2;k++){
    let r=w*(1.045-k*.17);
    f.grid(14,1,(u,v)=>{let q=2*u-1;f.add(local(r*q,226+110*pow(abs(q),3)-k*26-v*34,r),v?tile:snow)})
   }
  }
 }
 f.pipe([[x,y+1700*s,z],[x,y+2490*s,z]],v=>(1.02-v)*s*42,gold,6);
 for(let i=0;i<8;i++)f.ball(V(x,y+(1940+51*i)*s,z),[(77-i*5)*s,14*s,(77-i*5)*s],gold,7,4)
}
function lantern(f,lamp){
 const {x,y,z}=lamp;
 for(let i=0;i<10;i++)f.ball(V(x,y+166+i*38,z),[9,23,8],wood,7,4);
 f.box(x,y,z,147,215,147,(n,p)=>{
   let light=1-clamp(abs(p.y-y)*.008);
   return [255,174+77*light,64+129*light]
 },4,8);
 for(let i=-2;i<=2;i++){
   f.box(x+i*36.5,y,z+75,5,211,5,iron);f.box(x+75,y,z+i*36.5,5,211,5,iron);
   f.box(x,y+i*35,z,153,4,153,[88,46,22])
 }
 for(let s of [-1,1]){
   for(let j=0;j<3;j++)f.box(x,y+s*(108+j*9),z,182-j*13,9,182-j*13,j===1?[158,85,24]:iron);
   for(let t of [-1,1])f.box(x+74*s,y,z+74*t,12,224,12,wood)
 }
 f.grid(16,6,(u,v)=>{
   let a=u*tau,r=112*(1.05-v*.85),m=max(abs(cos(a)),abs(sin(a)));
   f.add(V(x+r*cos(a)/m,y+129+61*v*v+14*(1/m-1),z+r*sin(a)/m),v===0?gold:tint(iron,.65+v))
 })
 f.ball(V(x,y-137,z),[31,15,31],gold);
 f.ball(V(x,y-153,z),[11,12,11],iron)
}
export function makeTemple(){
 const f=new Forge();hills(f);
 for(let i=0;i<75;i++){
  let z=-7400-R()*5900,h=940+R()*1620;
  spruce(f,(R()-.5)*10400,-2600,z,h,.42+R()*.31)
 }
 for(let s of [-1,1]){
  for(let j=0;j<5;j++)spruce(f,s*(850+j*395),-1840,-5650-R()*1700,1470+R()*960,.87)
 }
 pagoda(f,-1460,-1270,-8080,.64);pagoda(f,2125,-1330,-13800,.87);
 for(let s of [-1,1]){
   // Distant windows and broken snow-lit ridgelines.
   for(let i=0;i<31;i++){
     let x=s*(124+i*135),y=-1870+R()*950,z=-11800+R()*1700;
     const ww=95+R()*68;
     f.box(x,y,z,ww,102,120,[17,24,41]);
     f.box(x,y+57,z,ww+26,19,143,[109,132,165]);
     for(let j=-1;j<=1;j++)f.box(x+j*33,y,z+63,18,43,5,tint([255,180,85],.36+R()*.58))
   }
 }
 // Colonnade and raised dais with snow resting on the guard rails.
 for(let j=0;j<24;j++){
   let z=-2375+j*212;
   f.box(0,-1122,z,5000,54,210,(n,p)=>{
     let q=grain(p.x*.0021,p.z*.072),hot=exp(-pow((abs(p.x)-670)/315,2));
     return tint(blend([35,24,23],[121,72,52],q),.64+.71*hot+.32*noise(p.x*.02,p.z*.15)*hot)
   },12,1)
 }
 for(let i=-4;i<=4;i++){
   let x=710*i+258;
   f.box(x,-726,-2310,101,780,112,wood,4,6);
   f.box(x,-332,-2310,139,46,146,iron);
   f.ball(V(x,-304,-2310),[99,39,94],snow,9,5)
 }
 for(let y of [-430,-803,-1021]){
   f.box(0,y,-2270,4900,78,77,wood,40,3);
   f.grid(120,5,(u,v)=>{
    const x=4900*(u-.5);f.add(V(x,y+37+sin(v*Math.PI)*(16+noise(x*.015,y)*32),-2323+110*v),tint(snow,.66+.3*sin(v*Math.PI*1.25)))
   })
 }
 for(let side of [-1,1]){
   for(let z of [-1800,1760]){
    let x=side*(z<0?1014:1610);
    f.grid(46,26,(u,v)=>{
     let a=tau*u,r=117+noise(u*38,v*3)*5,n=V(sin(a),0,cos(a)),p=V(x+r*n.x,-1140+2990*v,z+r*n.z);
     f.add(p,wood(n,p));
    });
    for(let [y,h,r] of [[-1050,120,321],[1230,69,274],[1310,93,340],[1400,71,450],[1480,70,522],[1570,70,689]])
      f.box(x,y,z,r,h,r,wood,4,2);
    f.pipe([[x,984,z],[x-side*109,1170,z],[x-side*305,1322,z]],63,wood,8)
   }
   f.box(side*914,1530,0,230,220,5000,wood,5,1)
 }
 // Gilded bosses and chamfered braces stand proud of the lintels.
 for(let s of [-1,1]){
   for(let j=0;j<5;j++){
     let x=s*(846-77*j),y=1194+63*j,z=-1592;
     f.box(x,y,z,136,84,233,wood,3,3);
     f.box(x,y,z+122,115,65,13,iron);
     f.ball(V(x,y,z+131),[22,22,9],(n)=>lit(gold,n,40),9,6)
   }
   for(let j=0;j<13;j++)f.box(s*(165+185*j),1748,60,122,119,5170,wood,3,3);
   for(let j=0;j<47;j++){
      let x=s*(743+R()*1512),z=-2100+R()*1950;
      f.ball(V(x,-1090,z),[32+R()*92,6+R()*27,36+R()*111],(n,p)=>tint(snow,.56+n.y*.22+noise(p.x*.017,p.z*.03)*.25),7,4);
   }
 }
 for(let i=0;i<18;i++)f.box(0,1809,-2600+305*i,5600,120,136,wood,5,1);
 f.box(0,1920,0,5600,111,5400,wood,5,1);
 // Stone foundation and the snow-covered apron outside the posts.
 f.box(0,-1250,0,4950,240,4880,[53,49,50]);
 f.box(0,-1380,0,5210,122,5140,[56,61,72]);
 f.box(0,-1476,0,5440,113,5380,[39,41,53]);
 f.box(0,-1551,0,9510,51,9170,[97,116,156]);
 f.box(0,1480,-1520,5500,208,145,wood,20,4);
 f.box(0,1713,0,300,249,4800,wood,6,8);
 for(let x of [-62,62])f.pipe([[x,1743,0],[x,1520,0],[x,1475,0]],21,wood,10);
 for(let l of lamps)lantern(f,l);
 surround(f);return f.finish('雪の鐘楼')
}
