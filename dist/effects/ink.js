// Split actual Yuji Boku outlines into irregular vector fragments. See type/OFL.txt.
import outlines from '../type/outlines.js'
import {rng,clamp,tau,sin,cos,min} from '../scene/forge.js?v=4'
const cache=new Map(),shapes=new Map();
function clip(poly,a,b){
 let old=poly[poly.length-1],out=[];
 const sign=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 let d=sign(old);
 for(const p of poly){
  let e=sign(p);
  if((d>0)!==(e>0)){
   const t=d/(d-e);
   out.push([old[0]+(p[0]-old[0])*t,old[1]+(p[1]-old[1])*t])
  }
  if(e>0)out.push(p);
  old=p;d=e
 }
 return out
}
function add(path,poly){
 if(poly.length<3)return;
 path.moveTo(...poly[0]);
 for(let k=1;k<poly.length;k++)path.lineTo(...poly[k]);
 path.closePath()
}
export function letter(name){
 if(cache.has(name))return cache.get(name);
 const path=new Path2D(),parts=[],rand=rng(name.charCodeAt(0));
 const contours=outlines[name].map(raw=>{
   let p=[];
   for(let i=0;i<raw.length;i+=2)p.push([raw[i]*.001,raw[i+1]*.001]);
   add(path,p);return p
 });
 const verts=Array.from({length:4},(_,j)=>Array.from({length:4},(_,i)=>[
   (i-1.5)*.38+(i===1||i===2?rand()*.15-.075:0),(j-1.5)*.38+(j===1||j===2?rand()*.15-.075:0)
 ]));
 for(let j=0;j<3;j++)for(let i=0;i<3;i++){
   let a=verts[j][i],b=verts[j][i+1],c=verts[j+1][i+1],d=verts[j+1][i];
   for(let face of [[a,b,c],[c,d,a]]){
    let piece=new Path2D(),present=false;
    for(let polygon of contours){
     let p=polygon;
     for(let h=0;h<3&&p.length;h++)p=clip(p,face[h],face[(h+1)%3]);
     if(p.length>=3){add(piece,p);present=true}
    }
    if(present)parts.push({piece,x:(face[0][0]+face[1][0]+face[2][0])/3,y:(face[0][1]+face[1][1]+face[2][1])/3})
   }
 }
 const packed={path,parts};cache.set(name,packed);return packed
}
export function wordShape(str,w){
 const id=str+"@"+w;
 if(shapes.has(id))return shapes.get(id);
 const size=w*min(.405,.855/str.length);
 const a=Array.from(str,(ch,i)=>({...letter(ch),offset:(i-(str.length-1)*.5)*size*.96,size}));
 if(shapes.size>75)shapes.clear();shapes.set(id,a);return a
}
export function inscription(ctx,glyphs,x,y,k,heat=0){
 for(let {path,offset,size} of glyphs){
   ctx.save();const q=offset/size;
   ctx.translate(x+offset*k,y+size*.012*q*q);
   ctx.transform(k*size*(1-.037*q*q),.025*q*k*size,0,size*k,0,0);
   const color=ctx.createLinearGradient(0,-.5,0,.5);
   color.addColorStop(0,heat?'#fffdda':'#ecc278');color.addColorStop(.42,'#fff3bf');color.addColorStop(.72,heat?'#ffdb74':'#e4b669');color.addColorStop(1,'#bc722b');
   ctx.fillStyle=color;
   ctx.lineWidth=.017;ctx.lineJoin='round';ctx.strokeStyle='#421a09c9';ctx.stroke(path);ctx.fill(path,'evenodd');
   ctx.restore()
 }
}
