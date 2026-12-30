import {isComplete} from './honor.js?v=7';
export const publicURL='https://chameleonjp-lab.github.io/bonnoumekkyaku_joyanokane/';
export const hashtag='#煩悩滅却の一打_除夜の鐘';

// Same copy for the share sheet, clipboard and X composer. No motion readings.
export function postFor({result},t){
 const n=result.count;
 if(!Number.isInteger(n)||n<0||n>108||result.practice)throw Error('Invalid result');
 const phrase=(n===1?t.shareOne:t.shareCount).replace('{n}',String(n));
 const text=phrase+'\n'+hashtag,post=text+'\n'+publicURL;
 if(post.length>=140||2*[...text].length+24>=280)throw Error('Invalid share length');
 const intent=new URL('https://x.com/intent/tweet');
 intent.searchParams.set('text',text);
 intent.searchParams.set('url',publicURL);
 return {post,href:intent.href}
}
// Use an ordinary same-tab HTTPS link in the X webview and on mobile.
// Retain only the displayed result and order in this history entry for Back.
export function snapshot({order,result}){
 if(result.practice||result.reason==='practice')return null;
 const {count,diff,power,reason,level,accuracy}=result;
 return {order:order.map(w=>w.no),result:{count,diff,power,reason,level,accuracy}}
}
export function restoreRun(data,words){
 const r=data?.result,ids=data?.order;
 if(!r||r.practice||r.reason==='practice'||(r.count===108&&!isComplete(r))||!Number.isInteger(r.count)||r.count<0||r.count>108||!Array.isArray(ids)||
    ids.length!==108||new Set(ids).size!==108||!ids.every(n=>Number.isInteger(n)&&n>=1&&n<=108))return null;
 return {order:ids.map(n=>words[n-1]),result:r}
}

// iOS needs a direct user gesture. Never await image generation inside a tap.
// Keep the public link inside the text, as a second URL item may displace the photo.
export function sharePayload(client,file,post){
 if(!file?.size||typeof client?.share!=='function'||typeof client.canShare!=='function')return null;
 const files=[file];
 try{
  if(!client.canShare({files}))return null;
  if(!post)return {files};
  const data={files,text:post};
  return client.canShare(data)?data:null
 }catch{return null}
}
export async function sendScore(client,file,post,timeoutMs=30000){
 const payload=sharePayload(client,file,post);
 if(!payload)return 'manual';
 let timer;
 try{
  // A stalled share extension must not permanently lock the buttons.
  const handoff=client.share(payload);
  const watchdog=new Promise(resolve=>{timer=setTimeout(()=>resolve('manual'),timeoutMs)});
  return await Promise.race([Promise.resolve(handoff).then(()=>'handed-off'),watchdog])
 }catch(error){
  return error?.name==='AbortError'?'cancelled':'manual'
 }finally{clearTimeout(timer)}
}
