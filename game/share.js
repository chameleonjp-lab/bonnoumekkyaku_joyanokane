export const publicURL='https://chameleonjp-lab.github.io/bonnoumekkyaku_joyanokane/';
export const hashtag='#煩悩滅却の一打_除夜の鐘';

// Keep the link, line breaks and the full hashtag, even for the longest translations.
// The post contains no score fields or raw device readings.
export function postFor({order,result},t){
 const word=order[result.count];
 const phrase=result.practice?t.shareTry:result.count===108?t.shareAll:
  result.count===0?t.shareZero:t.shareWord.replace('{word}',word.name||word.short);
 for(const line of [phrase,t.shareTry,'']){
  const text=[line,hashtag].filter(Boolean).join('\n'),post=text+'\n'+publicURL;
  if(post.length>=140 || 2*[...text].length+24>=280)continue;
  const intent=new URL('https://x.com/intent/tweet');
  intent.searchParams.set('text',text);
  intent.searchParams.set('url',publicURL);
  return {post,href:intent.href}
 }
 throw Error('Invalid share length')
}
// Use an ordinary same-tab HTTPS link in the X webview and on mobile.
// Retain only the displayed result and order in this history entry for Back.
export function snapshot({order,result}){
 const {count,diff,power,reason,practice,level,accuracy}=result;
 return {order:order.map(w=>w.no),result:{count,diff,power,reason,practice,level,accuracy}}
}
export function restoreRun(data,words){
 const r=data?.result,ids=data?.order;
 if(!r||!Number.isInteger(r.count)||r.count<0||r.count>108||!Array.isArray(ids)||
    ids.length!==108||new Set(ids).size!==108||!ids.every(n=>Number.isInteger(n)&&n>=1&&n<=108))return null;
 return {order:ids.map(n=>words[n-1]),result:r}
}

// iOS needs a direct user gesture. Never await image generation inside a tap.
// Keep the public link inside the text, as a second URL item may displace the photo.
export function sharePayload(client,file,post){
 if(!file?.size||!client?.share||!client.canShare)return null;
 const payload={files:[file],text:post};
 try{
  if(client.canShare({files:payload.files})&&client.canShare(payload))return payload;
 }catch{}
 return null
}
export async function sendScore(client,file,post){
 const payload=sharePayload(client,file,post);
 if(!payload)return 'manual';
 try{
  await client.share(payload);
  return 'handed-off'
 }catch(error){
  return error?.name==='AbortError'?'cancelled':'manual'
 }
}
