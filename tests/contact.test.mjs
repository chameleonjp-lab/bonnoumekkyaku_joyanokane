import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assemble} from '../dist/scene/model.js';
import {V} from '../dist/scene/forge.js';
import {pivot,logAt,logQ} from '../dist/scene/beam.js';
import {local} from '../dist/scene/hands.js';
import {swingAt,pullAt,PULL,PASS,CONTACT,DRAW} from '../dist/game/core.js';
import {Box3} from '../dist/lib/three.module.min.js';
import {readdirSync,readFileSync} from 'node:fs';
const stage=assemble();
test('true metric scene and finite vertices without texture inputs',()=>{
 stage.pose(0);stage.scene.updateMatrixWorld(true);
 const box=new Box3().setFromObject(stage.bell,true),size=box.getSize(V());
 assert.ok(Math.abs(size.x-1040)<1&&Math.abs(size.y-1540)<10);
 const beam=stage.beam.geometry;beam.computeBoundingBox();const dims=beam.boundingBox.getSize(V());
 assert.ok(Math.abs(dims.z-2100)<1);
 let tris=0;stage.scene.traverse(m=>{
  if(!m.isMesh)return;
  const g=m.geometry;
  assert.ok(g.index&&g.attributes.position.count===g.attributes.color.count);
  assert.ok(!g.attributes.uv&&!m.material.map);
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  assert.ok(g.attributes.color.array.every(Number.isFinite));
  tris+=g.index.count/3
 });
 assert.ok(tris>100000&&tris<610000);console.log({triangles:tris,dimensions:size.toArray()});
});
test('only the link preview is stored as an image, score cards can copy the 3D stage',()=>{
 const dir=new URL('../dist/',import.meta.url);
 for(let name of readdirSync(dir,{recursive:true})){
  if(name==='share/joya-bell.jpg')continue;
  assert.doesNotMatch(name,/\.(?:webp|png|jpeg|jpg|gif|avif|svg|ktx|bmp|hdr)$/i);
  if(name.startsWith('lib/')||!name.match(/\.(?:js|html|css)$/))continue;
  let source=readFileSync(new URL(name,dir),'utf8');
  if(name==='game/card.js')source=source.replace('c.drawImage(stage,0,sy,sw,sh,0,0,WIDTH,HEIGHT)','');
  if(name==='game/game.js')source=source.replace("const img=document.createElement('img');",'');
  assert.doesNotMatch(source,/createElement\(['"]img['"]|new Image\(|\bdrawImage\(|<img|<svg|data:image|TextureLoader|CanvasTexture|ImageBitmap|background-image/);
 }
});
test('log tangent to cast bell at impact only, actual boss vertices and end plane within a millimetre',()=>{
 const axis=V(0,0,1).applyQuaternion(logQ),a=stage.bell.geometry.attributes.position;
 let max=-Infinity;for(let j=0;j<a.count;j++){
  const p=V().fromBufferAttribute(a,j).sub(pivot),dot=axis.dot(p);
  if(p.addScaledVector(axis,-dot).length()<85)max=Math.max(max,dot)
 }
 assert.ok(max<=.02&&max>=-.92,'gap '+max);
 assert.equal(logAt(0,0,0).distanceTo(pivot),0);
 for(let i=0;i<930;i++){
  const d=swingAt(i);stage.pose(d);let gap=axis.dot(stage.swing.position)-max;
  if(i!==CONTACT)assert.ok(gap>0);
  if(i===CONTACT)assert.ok(gap<1);
 }
});
test('moving rope and grip stay together, hanging ends remain fixed at ceiling',()=>{
 for(let d=0;d<=DRAW;d+=4){
   stage.pose(d);stage.scene.updateMatrixWorld(true);
   for(let {mesh,end,ray} of stage.hangers)assert.ok(mesh.localToWorld(ray.clone()).distanceTo(end)<1e-5);
   for(let y of [0,-125,78])assert.ok(stage.grip.localToWorld(V(0,y,0)).distanceTo(stage.swing.localToWorld(local(0,y,0)))<1e-6);
 }
});
test('boss, both hands and calligraphy remain inside all target viewports',()=>{
 for(const [w,h] of [[320,568],[390,844],[402,874],[430,932]]){
  stage.frame(w,h);for(let d of [0,96,320]){
   stage.pose(d);stage.scene.updateMatrixWorld(true);for(let world of [V(0,393,535),V(0,605,450),stage.grip.localToWorld(V(0,0,0)),stage.grip.localToWorld(V(0,-125,0))]){
    let p=world.project(stage.cam);assert.ok(Math.abs(p.x)<.91&&Math.abs(p.y)<.91);
   }
  }
 }
});

test('draw leaves only the leading part on the right and takes both arms offscreen',()=>{
 for(const [w,h] of [[320,568],[390,844],[402,874],[430,932]]){
   stage.frame(w,h);stage.pose(DRAW);stage.scene.updateMatrixWorld(true);
   const screen=(mesh,x,y,z)=>mesh.localToWorld(V(x,y,z)).project(stage.cam);
   const first=screen(stage.beam,0,0,0);
   assert.ok(first.x>.8&&first.x<1&&Math.abs(first.y)<.7);
   let gripMin=Infinity,visibleMax=0;
   const hand=stage.grip.geometry.attributes.position;
   for(let i=0;i<hand.count;i++)gripMin=Math.min(gripMin,screen(stage.grip,hand.getX(i),hand.getY(i),hand.getZ(i)).x);
   assert.ok(gripMin>1);
   const log=stage.beam.geometry.attributes.position;
   for(let i=0;i<log.count;i++)if(screen(stage.beam,log.getX(i),log.getY(i),log.getZ(i)).x<=1)visibleMax=Math.max(visibleMax,log.getZ(i));
   assert.ok(visibleMax<420);
   console.log({w,h,visibleMax,gripMin})
 }
});
test('bell oscillates around the crown independently of the temple',()=>{
 stage.pose(0,1,1);stage.scene.updateMatrixWorld(true);
 assert.ok(stage.bell.localToWorld(V(0,0,0)).x>18);
 assert.ok(Math.abs(stage.bell.localToWorld(V(0,1475,0)).x)<.01);
 stage.pose(0,1,-1);assert.ok(stage.bell.localToWorld(V(0,0,0)).x< -18);
 assert.equal(stage.temple.position.length(),0)
});

test('mesh landmarks have opposite handedness through every pull, hold and strike',()=>{
 const g=stage.grip,attr=g.geometry.attributes.position,arms=g.userData.hands;
 const center=([start,n])=>{
   const v=V();
   for(let j=0;j<n;j++)v.add(V().fromBufferAttribute(attr,start+j));
   return v.multiplyScalar(1/n)
 };
 assert.equal(arms.length,2);
 for(const hand of arms){
   assert.equal(hand.fingers.length,4);
   assert.equal(hand.side,hand.center===0?1:-1);
   for(const finger of hand.fingers){
     let minR=Infinity;
     for(let i=finger.root[0];i<=finger.tip[0];i++)minR=Math.min(minR,Math.hypot(attr.getX(i),attr.getZ(i)));
     assert.ok(minR>=12.5&&minR<16,'pad vs 16mm rope radius '+minR)
   }
 }
 let minVol=Infinity,maxStretch=0,steps=0;
 for(const [w,h] of [[320,568],[390,844],[402,874],[430,932],[402,687]]){
   stage.frame(w,h);
   for(const rate of [30,60,120]){
    const hit=PULL+PASS*.8;
    const times=[0,PULL,hit,hit+CONTACT];
    for(let j=1;1000*j/rate<hit+CONTACT;j++)times.push(1000*j/rate);
    for(const t of times.sort((a,b)=>a-b)){
     const travel=t<hit?pullAt(t):swingAt(t-hit);
     stage.pose(travel);stage.scene.updateMatrixWorld(true);steps++;
     for(let o of stage.hangers)maxStretch=Math.max(maxStretch,Math.abs(1-o.mesh.scale.x));
     for(let m of arms){
       let [index,pinky,wrist,thumb]=[m.fingers[0].root,m.fingers[3].root,m.wrist,m.thumbTip].map(center);
       assert.ok(m.side*wrist.x>50&&m.side*thumb.x<9&&thumb.z>34);
       assert.ok(index.y>pinky.y&&thumb.y>m.center);
       const [a,b,c,d]=[index,pinky,wrist,thumb].map(q=>g.localToWorld(q));
       const signedVolume=V().crossVectors(a.sub(b),c.sub(b)).dot(d.sub(b));
       assert.ok(signedVolume*m.side<0);
       minVol=Math.min(minVol,Math.abs(signedVolume));
       assert.ok(g.localToWorld(V(0,m.center,0)).distanceTo(stage.swing.localToWorld(local(0,m.center,0)))<1e-5)
     }
    }
   }
 }
 console.log({steps,minVol,maxStretch});assert.ok(minVol>150000&&maxStretch<.025);
});
test('the one-way draw and release match at their boundaries',()=>{
 assert.equal(pullAt(-1),96);assert.equal(pullAt(PULL+PASS),DRAW);
 assert.equal(pullAt(PULL),swingAt(0));assert.equal(swingAt(CONTACT),0);
 for(let i=1;i<=PULL;i++)assert.ok(pullAt(i)>pullAt(i-1));
 for(let i=1;i<=CONTACT;i++)assert.ok(swingAt(i)<swingAt(i-1));
 for(let t=1;t<500;t++)assert.ok(swingAt(CONTACT+t)>0&&swingAt(CONTACT+t)<145)
});
