import * as T from '../lib/three.module.min.js';
import {V,pulse,sin,cos,clamp} from './forge.js?v=7';
import {makeTemple,moon,lamps} from './temple.js?v=7';
import {makeBell,strikePoint} from './bronze.js?v=7';
import {makeBeam,makeKnot,slings} from './beam.js?v=7';
import {makeGrip} from './hands.js?v=7';
import {SoftwareRenderer} from './cpu.js?v=7';
export function assemble(){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,.46,10,64000);
 cam.position.set(0,247,4490);
 const bell=makeBell(),temple=makeTemple(),grip=makeGrip(),beam=makeBeam(),tie=makeKnot(),hangers=slings();
 const swing=new T.Group();swing.name='振り子';swing.add(beam,grip,tie);
 bell.userData.fixed=temple.userData.fixed=true;
 scene.add(temple,bell,swing,...hangers.map(item=>item.mesh));
 const tmp=V(),delta=V(),offset=V();
 // The two sling pairs are fixed to the roof. Solve the two vertical
 // constraints for log height and pitch, keeping the requested draw and yaw.
 function lift(i){
   const {b,end,ray}=hangers[i];
   const q=tmp.copy(b).applyQuaternion(swing.quaternion).add(swing.position);
   const dx=q.x-end.x,dz=q.z-end.z;
   return end.y-Math.sqrt(Math.max(0,ray.lengthSq()-dx*dx-dz*dz))-q.y
 }
 let side=460;
 let lowered=false;
 function pose(travel,light=0,vibration=0,fall=null){
   if(fall||lowered){
    lowered=!!fall;
    cam.rotation.x=-(fall?.tilt||0);
    cam.updateMatrixWorld();
    temple.material.uniforms.gap.value=1095+(fall?.y||0);
    swing.visible=!fall?.outside;
    for(const h of hangers)h.mesh.visible=swing.visible
   }
   const k=travel/915;
   const x=travel*.09+(side-82.35)*k*k*k;
   let y=0;
   // Pivot the near end towards the right shoulder. The knot and both grips
   // follow the same transform, including between successive taps.
   const u=clamp((k-.106)/.894),bend=u*u*(2-u);
   const elbow=clamp((travel-96)/436);
   grip.flex(elbow*elbow*(3-2*elbow));
   let pitch=.131*bend;
   for(let j=0;j<5;j++){
     swing.rotation.set(pitch,.392*bend*bend,0,'YXZ');
     swing.position.set(x,y,travel).add(strikePoint).sub(offset.copy(strikePoint).applyQuaternion(swing.quaternion));
     if(j===4)break;
     const far=(lift(0)+lift(1))*.5,near=(lift(2)+lift(3))*.5;
     const change=(far-near)/1630;
     y+=far+230*change;pitch+=change
   }
   // Swing about the crown and flex the mouth in the perpendicular mode.
   bell.rotation.z=vibration*.014;
   bell.position.set(1475*sin(bell.rotation.z),0,0);
   bell.scale.set(1+vibration*.014,1,1-vibration*.014);
   if(fall){
     // Keep every point of the lip on or above the timber. Only the diameter rings.
     bell.rotation.z=0;
     bell.position.set(0,fall.y,0);
     bell.scale.set(1+fall.ring,1,1-fall.ring)
   }
   for(const {mesh,b,end,ray} of hangers){
    mesh.position.copy(b).applyQuaternion(swing.quaternion).add(swing.position);
    delta.copy(end).sub(mesh.position);
    mesh.scale.setScalar(delta.length()/ray.length());
    mesh.quaternion.setFromUnitVectors(tmp.copy(ray).normalize(),delta.normalize())
   }
   pulse.value=light
 }
 function frame(w,h){
   cam.aspect=w/h;cam.fov=2*Math.atan(.5/Math.min(1.47,cam.aspect*3.16))*180/Math.PI;
   cam.updateProjectionMatrix();cam.updateMatrixWorld();
   side=(4490-915-535)*cam.aspect*Math.tan(cam.fov*Math.PI/360)-57
 }
 pose(96);
 return {scene,cam,bell,temple,swing,beam,grip,tie,hangers,frame,pose}
}
export function mount(el){
 const world=assemble();
 let renderer;
 try {
  const context=el.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
  if(context)renderer=new T.WebGLRenderer({canvas:el,context,antialias:true})
 }catch{}
 if(!renderer)renderer=new SoftwareRenderer(el);
 let force=true,prior='',W,H;
 function draw(travel,amount=0,vibration=0,fall=null){
   const t=renderer.cpu?Math.round(travel/3)*3:travel;
   const id=Math.round(vibration*120)+":"+t+'_'+(renderer.cpu?0:Math.round(amount*20))+
     (fall?'|'+[Math.round(fall.y),Math.round(fall.tilt*10000),Math.round(fall.ring*1000),+fall.outside].join('/'):'');
   if(!force&&prior===id)return;
   force=false;prior=id;
   world.pose(t,amount,vibration,fall);renderer.render(world.scene,world.cam,id);
 }
 function resize(w,h){
    W=w;H=h;world.frame(w,h);
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1,Math.sqrt(1330000/(w*h))));
    renderer.setSize(w,h,false);force=true
 }
 const project=p=>{let v=p.clone().project(world.cam);return [(v.x+1)*W*.5,(1-v.y)*H*.5]};
 el.addEventListener('webglcontextrestored',()=>{force=true});
 function ground(){
  const front=project(V(0,-1095,516)),center=project(V(0,-1095,0)),edge=project(V(520,-1095,0));
  return {x:center[0],y:center[1],rx:edge[0]-center[0],ry:front[1]-center[1]}
 }
 return {draw,resize,ground,cpu:!!renderer.cpu,points:()=>({boss:project(strikePoint),ink:project(V(0,652,450)),moon:project(moon),lamps:lamps.map(project)})}
}
