import {contours,motto} from '../type/peace.js?v=7';

// Brush centre lines in the 100×100 writing square of each Yuji Boku outline.
// Each row starts with the width of the brush followed by successive (x,y) pairs.
export const strokes=[
 [
  [15,15,12,23,19,28,27],[19,4,38,14,44,24,54],[15,7,85,17,90,24,67],
  [12,34,21,41,25,41,48],[15,36,20,63,17,80,16,74,47],
  [10,43,35,63,33,70,34],[10,40,49,66,47,79,48],
  [12,36,62,61,61,75,60,83,62],[13,58,48,61,60,60,81],
  [14,26,82,37,85,68,80,84,80,97,86]
 ],
 [
  [12,22,9,28,12,17,23],[10,13,23,21,27,19,44,15,55],
  [12,17,24,42,19,41,31,41,56,31,50],[8,26,25,31,31],
  [10,3,38,10,41,28,36,50,35],[8,26,40,33,46],
  [10,50,11,58,15,55,24,51,31],[12,57,16,73,13,82,14,73,22,75,26,92,25],
  [12,51,32,59,34,77,32,71,42,66,48,55,54,45,56],
  [13,52,37,67,48,79,53,89,54],
  [11,21,63,28,66,66,63,86,64],[13,48,54,53,63,53,90,45,92,31,84],
  [12,48,65,32,77,22,82,11,87],[15,54,66,72,79,88,86,94,88]
 ],
 [
  [15,37,8,50,11,49,21],[14,10,23,18,29,13,50],
  [15,16,25,45,22,75,21,88,27,76,38],
  [11,30,27,37,33,35,54],[9,36,41,46,39,54,40],
  [13,10,58,19,59,37,55,54,55],[13,36,55,35,90,31,91,23,82],
  [13,21,64,16,75,17,82],[12,41,62,47,69,51,76],
  [14,51,44,58,46,78,44,73,62,66,73,52,83,43,88],
  [15,55,55,68,72,77,85,89,89]
 ],
 [
  [11,8,21,14,25,33,23,47,24],[10,10,33,19,35,38,32,47,35],
  [12,22,9,30,17,27,43],[11,1,43,9,45,38,43,51,44],
  [11,11,51,17,55,15,85,18,92],[13,15,53,39,50,41,56,40,90,34,88,25,82],
  [10,14,63,25,63,34,64],[9,15,74,26,72,36,73],
  [11,58,10,64,15,61,23,49,37],[12,62,20,78,20,83,23,76,32,71,41],
  [12,49,40,55,44,86,42,85,56,82,66],
  [11,48,52,58,54,85,53,99,55],[10,51,64,58,66,84,64,92,66],
  [14,65,40,70,49,70,89,67,93,55,86]
 ]
];
const min=Math.min,max=Math.max;
export const unit=v=>min(1,max(0,v));
export const smooth=v=>{let t=unit(v);return t*t*(3-2*t)};
export const writing=[];
let elapsed=0;
for(const [column,rows] of strokes.entries()){
 for(const [index,[width,...points]] of rows.entries()){
  const segments=[];let length=0;
  for(let j=2;j<points.length;j+=2){
   const dx=points[j]-points[j-2],dy=points[j+1]-points[j-1],size=Math.hypot(dx,dy);
   segments.push({x:points[j-2],y:points[j-1],dx,dy,size,start:length});length+=size
  }
  const duration=Math.round(68+length*1.22);
  writing.push({column,index,width,points,segments,length,start:elapsed,duration,end:elapsed+duration});
  elapsed+=duration+24
 }
 elapsed+=197
}
export const WRITTEN=writing.at(-1).end;
let outlines;
const shape=i=>(outlines??=contours.map(d=>new Path2D(d)))[i];
function writeSegment(c,s,t){
 const distance=s.length*(.3*t+.7*smooth(t));
 let x,y;
 c.beginPath();c.moveTo(s.points[0]*10,s.points[1]*10);
 for(const p of s.segments){
   const f=unit((distance-p.start)/p.size);
   x=p.x+f*p.dx;y=p.y+f*p.dy;
   c.lineTo(10*x,10*y);if(f<1)break
 }
 c.lineWidth=s.width*10;c.stroke();
 return [x*10,y*10]
}
// Use the same ink contours in the scene and on the exported result.
export function heading(c,cx,cy,em,fill){
 c.save();c.translate(cx-2.27*em,cy-em*.50);c.scale(em/1000,em/1000);
 c.fillStyle=fill;
 for(let i=0;i<motto.length;i++){c.fill(shape(i));c.translate(1180,0)}
 c.restore()
}
export function inscribe(c,time,w,h,reduced){
 const size=min(w*.384,h*.184),top=(h-size*4.23)*.46;
 let head=null;
 c.save();c.translate((w-size)/2,top);c.scale(size/1000,size/1000);
 for(let i=0;i<4;i++){
  const path=shape(i),lines=writing.filter(s=>s.column===i);
  if(time<lines[0].start)break;
  const done=time-lines.at(-1).end;
  c.save();
  const ink=c.createLinearGradient(0,0,860,960);
  ink.addColorStop(0,'#231b23');ink.addColorStop(.44,'#422617');ink.addColorStop(.72,'#231516');ink.addColorStop(1,'#593716');
  c.fillStyle=c.strokeStyle=ink;
  if(done>=60){
   c.fill(path)
  }else{
   c.save();c.clip(path);c.lineJoin='round';c.lineCap='round';
   for(const s of lines){
    if(time<s.start)break;
    const f=unit((time-s.start)/s.duration);
    const tip=writeSegment(c,s,f);
    if(f<1)head={i,tip,f}
   }
   c.restore();
   if(done>=0){c.globalAlpha*=smooth(done/60);c.fill(path)}
  }
  c.restore();c.translate(0,1080)
 }
 c.restore();
 if(head&&!reduced){
  const x=(w-size)/2+size*head.tip[0]/1000,y=top+size*(head.i*1.08+head.tip[1]/1000);
  const r=size*(.05+.038*Math.sin(Math.PI*head.f));
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,'#fff9ce');glow.addColorStop(.32,'#ec9624cf');glow.addColorStop(1,'#ff9b1800');
  c.fillStyle=glow;c.fillRect(x-r,y-r,r*2,r*2);
  for(let j=1;j<=6;j++){
    const a=j*15.27+.6*head.f;
    c.fillStyle=j%2?'#ba6617ac':'#ffdc52';
    c.fillRect(x+Math.cos(a)*j*r*.36,y+Math.sin(a)*j*r*.4-5*head.f,1.2,1.8)
  }
 }
 return {size,top}
}
