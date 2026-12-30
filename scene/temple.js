import {Forge,V,tau,cos,sin,pow,abs,noise,grain,max,min,hypot,exp,lit,profile,strand,forward,up,tint,clamp,blend,rng} from './forge.js?v=7'
export const lamps=[V(-521,789,390),V(550,844,124)];
export const moon=V(-4350,2210,-30500);
let R;
const gold=[211,147,62],iron=[46,34,30],snow=[126,154,190];
const wood=(n,p)=>{
 let x=p.x+p.z*.62,y=p.y;
 let q=grain(x*.062,y*.0025)+noise(x*.69,y*.009)*.24;
 let a=clamp(1.43-p.distanceTo(lamps[0])/1720)+.89*clamp(1.42-p.distanceTo(lamps[1])/1670);
 return lit(blend([47,23,16],[151,81,42],q*q),n,19,.54+a*.78)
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
   const h=(ridge-.36)*3150-840*k-4200*clamp((-cos(t)-.64)*3);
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
 f.grid(105,39,(u,v)=>{
  let p=V((u-.5)*86000,v*49000-23500,-32000);
  let d=p.distanceTo(moon)/6100,cloud=grain(u*23,v*74);
  let c=blend([5,10,28],[44,74,120],clamp(1-(v-.42)*3.81));
  f.add(p,tint(blend(c,[123,165,223],1.02*exp(-d*1.9)),.72+cloud*.49));
 });
 f.ball(moon,441,(n,p)=>blend([177,203,227],[252,255,252],grain(p.x*.006,p.y*.006)+n.y*.3),36,22);
 for(let i=0;i<790;i++){
  let a=V(15500*(R()-.5),R()*15500-1500,-30000),sz=R()**3*27+4;
  f.tri(a.clone().add(V(-sz,0,0)),a.clone().add(V(sz,sz*.7,0)),a.clone().add(V(0,-sz,0)),tint(snow,.36+R()))
 }
 for(let j=0;j<4;j++){
  let z=-25100+5100*j;
  f.grid(162,14,(u,v)=>{
    let x=28000*(u-.5),h=grain(x*.00034,73*j+19)*2890-770-420*j+302*sin(x*.0011+j);
    let a=V(x,h-9600*v,z+v*2100+900*noise(u*59,v*6));
    let b=blend([54,79,119],[9,19,43],j*.27);
    f.add(a,blend(b,[161,188,227],max(0,.99-v*3.4)*pow(noise(x*.0034-v*7,v*7),1.87)))
  })
 }
}
function spruce(f,x,y,z,h,brightness){
 const close=brightness>.8,tiers=close?11:7,rays=close?10:6;
 const dark=tint([14,29,52],brightness),ice=tint(snow,brightness*.81);
 f.box(x,y+.36*h,z,h*.028,.72*h,h*.028,dark);
 const yaw=R()*tau;
 // Stagger the boughs, put a ridge of snow on the upper side of each
 // branch and split the lower fringe into drooping sprays.
 for(let j=0;j<tiers;j++){
  const q=j/tiers,b=y+(.98-q*.88)*h,r=(.028+.177*q)*h;
  for(let m=0;m<rays;m++){
   const a=tau*m/rays+.46*j+yaw+R()*.15,dx=sin(a),dz=cos(a);
   const l=r*(.69+.5*R()),k=h*(.066+.074*R()),wide=l*(close?.34:.58);
   const at=(v,t=0,rise=0)=>V(x+dx*v*l+dz*t*wide,b-k*(.79*v+.23*v*v)+rise,z+dz*v*l-dx*t*wide);
   const root=at(-.03,0,h*.031),mid=at(.56,0,k*.2),left=at(.82,-1,-k*.21),right=at(.87,.95,-k*.17),tip=at(1.1,0,-k*.07);
   const shade=tint(ice,.46+.47*R()),cap=tint(ice,.77+.36*R());
   f.tri(root,mid,left,shade,cap,dark);f.tri(root,right,mid,shade,dark,cap);
   f.tri(mid,tip,left,cap,shade,dark);f.tri(mid,right,tip,cap,dark,shade);
   if(!close)continue;
   for(let i=-2;i<=2;i++){
     const u=.77-.09*abs(i),w=.42*i,drop=k*(.16+R()*.36),p=at(u,w,.076*k);
     const t=at(u+.31+R()*.2,w*1.27,-drop),edge=at(u+.12,w-.38,-drop*.84);
     const shoulder=at(u+.27,w+.24,-drop*.15);
     f.tri(p,t,edge,shade,tint(dark,1.44),dark);
     f.tri(p,shoulder,t,cap,shade,dark);
     f.tri(at(u-.14,w*.7,k*.12),p,shoulder,cap,shade,cap)
   }
  }
 }
}
function pagoda(f,x,y,z,s,spire=true){
 const red=[78,38,29],tile=[22,31,56];
 for(let j=0;j<4;j++){
  const w=(790-76*j)*s,base=y+j*434*s;
  f.box(x,base+150*s,z,w,410*s,w,red);
  f.box(x,base+46*s,z,w*1.35,44*s,w*1.31,[49,31,33]);
  f.box(x,base+143*s,z+w*.54,w*.98,14*s,9,[61,32,31]);
  for(let i=-3;i<=3;i++)
   f.box(x+i*w/8,base+138*s,z+w*.52,w*.084,140*s,16*s,tint([255,190,117],.42+.58*R()))
  for(let a=0;a<4;a++){
   const local=(xx,yy,zz)=>V(x+xx*cos(a*tau/4)+zz*sin(a*tau/4),base+yy*s,z-xx*sin(a*tau/4)+zz*cos(a*tau/4));
   f.grid(14,4,(u,v)=>{
    let edge=abs(u-.5)*2;
    const r=w*(.35+.69*v),p=local((u*2-1)*r,512-295*v+110*pow(v*edge,3),r);
    f.add(p,v>.93?tint(tile,.7):tint(snow,.78-v*.33+.22*noise(13*u+7*j,v*4)))
   })
   for(let k=0;k<2;k++){
    let r=w*(1.045-k*.17);
    f.grid(14,1,(u,v)=>{let q=2*u-1;f.add(local(r*q,226+110*pow(abs(q),3)-k*26-v*34,r),v?tile:snow)})
   }
  }
 }
 if(!spire)return;
 f.pipe([[x,y+1700*s,z],[x,y+2490*s,z]],v=>(1.02-v)*s*42,tint(gold,.64),6);
 for(let i=0;i<8;i++)f.ball(V(x,y+(1940+51*i)*s,z),[(77-i*5)*s,14*s,(77-i*5)*s],tint(gold,.7),7,4)
}
function lantern(f,lamp){
 const {x,y,z}=lamp;
 for(let i=0;i<26;i++){
  const yy=y+181+i*25;
  if(yy>1520)break;
  f.grid(10,4,(u,v)=>{
   const a=u*tau,b=v*tau,w=(9+3*cos(b))*cos(a),d=3*sin(b);
   f.add(V(x+(i%2?w:d),yy+(16+3*cos(b))*sin(a),z+(i%2?d:w)),tint(gold,.3+.42*max(0,cos(b))))
  })
 }
 f.box(x,1570,z,94,223,92,wood);
 f.box(x,1462,z,100,18,99,iron);
 f.box(x,y,z,147,215,147,(n,p)=>{
   let light=1-clamp(abs(p.y-y)*.008);
   return [255,174+77*light,64+129*light]
 },4,8);
 for(let i=-2;i<=2;i++){
   f.box(x+i*36.5,y,z+75,5,211,5,iron);f.box(x+75,y,z+i*36.5,5,211,5,iron);
   f.box(x,y+i*35,z,153,4,153,[88,46,22]);
   f.box(x+i*36.5,y,z-75,5,211,5,iron);f.box(x-75,y,z+i*36.5,5,211,5,iron)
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
 f.ball(V(x,y-153,z),[11,12,11],iron);
 for(let s of [-1,1])for(let t of [-1,1]){
   f.ball(V(x+80*s,y-111,z+80*t),[10,8,10],gold,8,4);
   f.pipe([[x+s*15,y+188,z+t*15],[x+s*73,y+158,z+t*73],[x+s*112,y+138,z+t*112],[x+s*126,y+153,z+t*126]],4,gold,6)
 }
 // Thin diagonal kumiko strips meet at a diamond in the luminous paper.
 for(let side of [-1,1])for(let j of [-1,1]){
   for(let k of [-1,1]){
    f.pipe([[x,y+65*j,z+side*79],[x+k*36,y,z+side*79]],2.35,[102,53,25],4,2);
    f.pipe([[x+side*79,y+65*j,z],[x+side*79,y,z+k*36]],2.35,[102,53,25],4,2)
   }
 }
}
export function makeTemple(){
 R=rng(8375);const f=new Forge();hills(f);
 for(let i=0;i<52;i++){
  let z=-7400-R()*5900,h=940+R()*1620;
  spruce(f,(R()-.5)*10400,-2600,z,h,.42+R()*.3)
 }
 for(let s of [-1,1]){
  for(let j=0;j<5;j++)spruce(f,s*(862+j*376),-2070,-5650-R()*1700,1430+R()*970,.93)
 }
 pagoda(f,-1350,-1170,-7380,.73);pagoda(f,1910,-1210,-12800,.91);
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
 // Set the monastery below the bell, separated from the mountains by trees.
 pagoda(f,20,-2370,-6320,.882,false);
 for(let s of [-1,1]){
   spruce(f,544*s,-2020,-5240,1620+(s+1)*175,.87);
   for(let k=0;k<5;k++){
     const x=s*(115+k*203),z=-4240-171*k,y=-1460+k*53;
     f.box(x,y,z,212,282,265,[31,28,35]);
     f.box(x,y+141,z,243,31,321,[32,37,46]);
     f.box(x,y+164,z,238,29,308,tint(snow,.77));
     for(let j=-2;j<=2;j++)f.box(x+j*32,y+33,z+136,26,91,5,tint([251,167,77],.62+.34*R()))
     f.box(x,y+42,z+146,178,10,9,iron)
   }
 }
 // Colonnade and raised dais with snow resting on the guard rails.
 for(let j=0;j<24;j++){
   let z=-2375+j*212;
   f.box(0,-1122,z,5000,54,210,(n,p)=>{
     let q=grain(p.x*.0021,p.z*.072),hot=exp(-pow((abs(p.x)-518)/211,2));
     return tint(blend([36,24,26],[109,67,50],q),.76+.71*hot+.42*noise(p.x*.02,p.z*.15)*hot)
   },8,1);
   f.box(0,-1096,z+103,5000,3,4,[19,14,14]);
 }
 for(let i=-4;i<=4;i++){
   let x=710*i+258;
   f.box(x,-726,-2310,101,780,112,wood,4,6);
   f.box(x,-332,-2310,139,46,146,iron);
   f.ball(V(x,-304,-2310),[94,39,88],(n,p)=>tint(snow,.67+n.y*.4+.14*noise(p.x*.06,p.z*.05)),11,6)
 }
 for(let y of [-430,-803,-1021]){
   f.box(0,y,-2270,4900,78,77,wood,9,3);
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
   f.box(side*914,1530,0,230,220,5000,wood,5,1);
   f.box(side*1310,1485,1760,895,95,166,wood,5,2);
   // Curved supports, brass pegs and carved collars facing the bell.
   for(let s of [-1,1]){
     const z=s<0?-1800:1760,dx=s<0?-26:570;
     for(let j=0;j<3;j++){
       let x=side*(dx+905-j*134),y=1370+j*72;
       f.box(x,y,z,270,74,278,wood,3,2);
       for(let k of [-1,1]){
        f.box(x,y,z+145*k,103,69,14,iron);
        f.ball(V(x,y,z+154*k),[20,20,9],n=>lit(gold,n,40),10,5)
       }
     }
     f.pipe([[(1040+dx)*side,837,z],[(950+dx)*side,1054,z],[(780+dx)*side,1220,z],[(540+dx)*side,1346,z]],v=>55+14*cos(v*12),wood,11,14);
     for(let k of [-1,1])f.pipe([[(1040+dx)*side,858,z+42*k],[(950+dx)*side,1054,z+42*k],[(780+dx)*side,1220,z+42*k],[(540+dx)*side,1346,z+42*k]],7,tint(gold,.62),5,14)
   }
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
 f.box(0,1480,-1520,5500,208,145,wood,10,4);
 f.box(0,1713,0,300,249,4800,wood,6,8);
 f.box(0,1658,287,1290,86,490,wood,6,3);
 for(let s of [-1,1]){
   f.box(0,1617,s*2510,5600,153,162,wood,5,2);
   f.box(0,1567,s*2594,5594,26,16,[121,78,37]);
   for(let i=-14;i<=14;i++){
     const x=189*i;
     f.box(x,1733,s*2600,121,105,87,iron,2,2);
     f.box(x,1733,s*2649,96,79,11,[113,63,31]);
     f.ball(V(x,1733,s*2658),[19,19,9],n=>lit(gold,n,35),8,4)
   }
   for(let z of [-1800,1760]){
     let x=s*(z<0?1014:1610);
     for(let y of [-947,1106,1160]){
       f.pipe([[x,y-19,z],[x,y+18,z]],v=>124+6*sin(v*3.14159),n=>lit([73,54,38],n,11),28,4,forward);
       for(let i=0;i<10;i++){
         let t=i*tau*.1;
         f.ball(V(x+130*cos(t),y,z+130*sin(t)),8,n=>lit(gold,n,25),6,4)
       }
     }
   }
 }
 for(let x of [-62,62])f.pipe([[x,1743,0],[x,1520,0],[x,1475,0]],21,wood,10);
 for(let l of lamps)lantern(f,l);
 surround(f);return f.finish('雪の鐘楼')
}
