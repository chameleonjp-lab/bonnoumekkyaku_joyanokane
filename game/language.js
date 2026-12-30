import ja from '../lang/ja.js?v=6';
import original from '../data/words.js?v=6';

export const languages={
 ja:'日本語',en:'English',es:'Español','pt-BR':'Português (Brasil)','zh-Hans':'简体中文',
 fr:'Français',de:'Deutsch',ko:'한국어',ru:'Русский',it:'Italiano','zh-Hant':'繁體中文',
 id:'Bahasa Indonesia',tr:'Türkçe',vi:'Tiếng Việt',th:'ไทย'
};
export const storageKey='joya.language';
export function chooseLocale(preferences){
 for(const pref of preferences){
  const id=String(pref).toLowerCase().replaceAll('_','-');
  const lang=id.split('-')[0];
  if(lang==='zh')return /^zh-(?:hant|tw|hk|mo)\b/.test(id)?'zh-Hant':'zh-Hans';
  if(lang==='pt')return 'pt-BR';
  if(Object.hasOwn(languages,lang))return lang;
 }
 return 'ja'
}
export const withNumber=(str,n)=>str.replace('{n}',String(n));
export const pageTitle=(code,t)=>t.kicker+(code==='ja'?'　':' · ')+t.title;
const names=[...new Set(original.map(x=>x.short))],tags=[...new Set(original.map(x=>x.tag))];
export function localizedWords(terms){
 return original.map(w=>{
   if(!terms)return {...w,name:w.short,category:w.tag,label:w.title,meaning:w.desc};
   const name=terms.names[names.indexOf(w.short)],category=terms.tags[tags.indexOf(w.tag)];
   return {...w,name,category,label:name+' · '+category,meaning:terms.meanings[w.no-1]}
 })
}
export async function loadLocale(id){
 const code=Object.hasOwn(languages,id)?id:'ja';
 const pack=code==='ja'?{default:ja}:await import('../lang/'+code+'.js?v=6');
 return {code,ui:pack.default,words:localizedWords(pack.terms)}
}
export function applyLocale(code,t){
 const root=document.documentElement;
 root.lang=code;
 root.classList.toggle('local',code!=='ja');
 root.classList.toggle('cjk',/^(ja|zh-|ko)/.test(code));
 document.title=pageTitle(code,t);
 document.getElementById('game').setAttribute('aria-label',document.title);
 const text={
  '#tagline':'kicker','h1':'title','.verse':'verse','#start span':'start','#loading span':'loading',
  '#retry':'reload','#repairAudio':'restore','#cleared':'purge','#seals span':'noLuck',
  '#stats div:first-child small':'timing','#stats div:last-child small':'power',
  '#detailsTitle span':'details','#goneTab span':'goneBtn','#leftTab span':'leftBtn',
  '#top':'home','#share span':'share','#shareCopy':'shareCopy','#imageButton':'scoreImage','#saveScore':'saveImage','#postX':'openX','#shareFile':'shareWithImage','#shareHeading':'scoreImage','#viewText':'view','#back':'backResult'
 };
 for(const [selector,key] of Object.entries(text))document.querySelector(selector).textContent=t[key];
 for(const key of ['help','pause','language'])document.getElementById(key).setAttribute('aria-label',t[key]);
 document.getElementById('code').textContent=code==='zh-Hans'?'简':code==='zh-Hant'?'繁':code.slice(0,2).toUpperCase();
 document.getElementById('closeShare').setAttribute('aria-label',t.close);
 document.getElementById('language').value=code;
}
