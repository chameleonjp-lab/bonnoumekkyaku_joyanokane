import * as T from '../lib/three.module.min.js';
import {V,pulse,sin,cos,clamp} from './forge.js';
import {makeTemple,moon,lamps} from './temple.js';
import {makeBell,strikePoint} from './bronze.js';
import {makeBeam,makeKnot,slings} from './beam.js';
import {makeGrip} from './hands.js';
import {SoftwareRenderer} from './cpu.js';
export function assemble(){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,.46,10,64000);
 cam.position.set(0,247,4490);
 const bell=makeBell(),temple=makeTemple(),grip=makeGrip(),beam=makeBeam(),tie=makeKnot(),hangers=slings();
 const swing=new T.Group();swing.name='振り子';swing.add(beam,grip,tie);
 bell.userData.fixed=temple.userData.fixed=true;
 scene.add(temple,bell,swing,...hangers.map(item=>item.mesh));
 const tmp=V(),delta=V(),offset=V();
 let side=460;
 function pose(travel,light=0,vibration=0){
   const k=travel/915;
   const x=travel*.09+(side-82.35)*k*k;
   const y=1680-Math.sqrt(Math.max(0,1680*1680-travel*travel-x*x));
   // Pivot the near end towards the right shoulder. The knot and both grips
   // follow the same transform, including between successive taps.
   const bend=clamp((k-.106)/.894);
   swing.rotation.set(.131*bend,.392*bend*bend,0,'YXZ');
   swing.position.set(x,y,travel).add(strikePoint).sub(offset.copy(strikePoint).applyQuaternion(swing.quaternion));
   // Swing about the crown and flex the mouth in the perpendicular mode.
   bell.rotation.z=vibration*.014;
   bell.position.set(1475*sin(bell.rotation.z),0,0);
   bell.scale.set(1+vibration*.014,1,1-vibration*.014);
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
 function draw(travel,amount=0,vibration=0){
   const t=renderer.cpu?Math.round(travel/3)*3:travel;
   const id=Math.round(vibration*120)+":"+t+'_'+(renderer.cpu?0:Math.round(amount*20));
   if(!force&&prior===id)return;
   force=false;prior=id;
   world.pose(t,amount,vibration);renderer.render(world.scene,world.cam,id);
 }
 function resize(w,h){
    W=w;H=h;world.frame(w,h);
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1,Math.sqrt(1330000/(w*h))));
    renderer.setSize(w,h,false);force=true
 }
 const project=p=>{let v=p.clone().project(world.cam);return [(v.x+1)*W*.5,(1-v.y)*H*.5]};
 el.addEventListener('webglcontextrestored',()=>{force=true});
 return {draw,resize,cpu:!!renderer.cpu,points:()=>({boss:project(strikePoint),ink:project(V(0,652,450)),moon:project(moon),lamps:lamps.map(project)})}
}
