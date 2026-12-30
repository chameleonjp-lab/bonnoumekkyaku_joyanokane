// The identical vertices, colours, transforms and depth test are retained on non-WebGL devices.
import {Matrix4} from '../lib/three.module.min.js';
export class SoftwareRenderer {
 constructor(el){
   this.canvas=el;this.ctx=el?.getContext('2d',{alpha:false});this.ratio=1;this.cpu=true;
   this.mv=new Matrix4();this.proj=new Matrix4();this.xyz=new Float32Array(1);this.source=null;
 }
 setPixelRatio(pixel){this.ratio=Math.min(2,pixel)}
 setSize(w,h){
   const s=this.ctx?Math.min(this.ratio,Math.sqrt(960000/(w*h)),1340/h):1;
   this.w=Math.floor(w*s);this.h=Math.floor(h*s);
   if(this.ctx){
    this.canvas.width=this.w;this.canvas.height=this.h;this.data=this.ctx.createImageData(this.w,this.h);
    this.rgba=new Uint32Array(this.data.data.buffer)
   }else this.rgba=new Uint32Array(this.w*this.h);
   this.depth=new Float32Array(this.w*this.h);this.source=null;this.frame=null;
 }
 render(scene,cam,frameId){
  if(frameId!=null&&frameId===this.frame)return;
  if(this.view!==cam.rotation.x){this.source=null;this.view=cam.rotation.x}
  this.frame=frameId;scene.updateMatrixWorld(true);cam.updateMatrixWorld();
  this.proj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const bell=scene.getObjectByName('梵鐘');
  if(!this.source){
    this.depth.fill(0);this.rgba.fill(this.clear||0xff1d0f08);
    scene.traverseVisible(m=>{if(m.isMesh&&m.userData.fixed&&m.name!=='梵鐘')this.draw(m)});
    if(this.back?.length!==this.rgba.length){
     this.back=new Uint32Array(this.rgba.length);this.zback=new Float32Array(this.depth.length);
    }
    this.back.set(this.rgba);this.zback.set(this.depth);
    scene.traverseVisible(m=>{if(m.isMesh&&m.userData.fixed&&m.name==='梵鐘'&&!m.position.y)this.draw(m)});
    if(this.rest?.length!==this.rgba.length){
     this.rest=new Uint32Array(this.rgba.length);this.zsource=new Float32Array(this.depth.length);
    }
    this.source=this.rest;
    if(!bell?.position.y){this.rest.set(this.rgba);this.zsource.set(this.depth)}
    if(bell?.position.y)this.draw(bell)
  }else{
    if(bell?.userData.fixed&&(bell.rotation.z||bell.position.y)){
      this.rgba.set(this.back);this.depth.set(this.zback);this.draw(bell)
    }else{this.rgba.set(this.source);this.depth.set(this.zsource)}
  }
  scene.traverseVisible(m=>{if(m.isMesh&&!m.userData.fixed)this.draw(m)});
  if(this.ctx)this.ctx.putImageData(this.data,0,0)
 }
 draw(m){
   const G=m.geometry,A=G.attributes.position.array,C=G.attributes.color.array,I=G.index.array;
   if(this.xyz.length<A.length)this.xyz=new Float32Array(A.length);
   const Q=this.xyz,W=this.w,H=this.h,Z=this.depth,P=this.rgba,M=this.mv.multiplyMatrices(this.proj,m.matrixWorld).elements;
   const ortho=M[15]===1&&M[3]===0&&M[7]===0&&M[11]===0;
   for(let i=0;i<A.length;i+=3){
     const x=A[i],y=A[i+1],z=A[i+2],iz=1/(M[3]*x+M[7]*y+M[11]*z+M[15]);
     Q[i]=(1+(M[0]*x+M[4]*y+M[8]*z+M[12])*iz)*W*.5;
     Q[i+1]=(1-(M[1]*x+M[5]*y+M[9]*z+M[13])*iz)*H*.5;
     Q[i+2]=ortho?1-M[2]*x-M[6]*y-M[10]*z-M[14]:iz
   }
   for(let i=0;i<I.length;i+=3){
    const i0=I[i]*3,i1=I[i+1]*3,i2=I[i+2]*3;
    const xa=Q[i0],ya=Q[i0+1],xb=Q[i1],yb=Q[i1+1],xc=Q[i2],yc=Q[i2+1];
    const loX=Math.max(0,Math.ceil(Math.min(xa,xb,xc)-.5)),hiX=Math.min(W-1,Math.floor(Math.max(xa,xb,xc)-.5));
    const loY=Math.max(0,Math.ceil(Math.min(ya,yb,yc)-.5)),hiY=Math.min(H-1,Math.floor(Math.max(ya,yb,yc)-.5));
    if(hiX<loX||hiY<loY)continue;
    const dx=xb-xa,dy=yb-ya,ex=xc-xa,ey=yc-ya,det=dx*ey-ex*dy;
    if(Math.abs(det)<1e-7)continue;
    const sx=ey/det,sy=-ex/det,vx=-dy/det,vy=dx/det;
    const z=Q[i0+2],zb=Q[i1+2],zc=Q[i2+2],dz=zb-z,ez=zc-z;
    if(Math.min(z,zb,zc)<=0)continue;
    const r=C[i0]*255,g=C[i0+1]*255,b=C[i0+2]*255,
     dr=C[i1]*255-r,dg=C[i1+1]*255-g,db=C[i1+2]*255-b,
     er=C[i2]*255-r,eg=C[i2+1]*255-g,eb=C[i2+2]*255-b;
    const qx=loX+.5-xa;
    for(let y=loY;y<=hiY;y++){
     let s=qx*sx+(y+.5-ya)*sy,v=qx*vx+(y+.5-ya)*vy,idx=y*W+loX;
     for(let x=loX;x<=hiX;x++,s+=sx,v+=vx,idx++){
      if(s<-.00001||v<-.00001||s+v>1.00001)continue;
      let k=z+s*dz+v*ez;if(k<=Z[idx])continue;
      const grain=1+((((Math.imul(idx,11291927)^Math.imul(idx,18799))>>>7)%1023)/1023-.5)*.139;
      const R=Math.min(255,(r+s*dr+v*er)*grain),G=Math.min(255,(g+s*dg+v*eg)*grain),B=Math.min(255,(b+s*db+v*eb)*grain);
      P[idx]=0xff000000|R|(G<<8)|(B<<16);Z[idx]=k;
     }
    }
   }
 }
}
