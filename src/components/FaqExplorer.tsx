"use client";
import {useEffect,useMemo,useState} from 'react';
import {faqLabels,faqTopics,filterFaqs,type FaqEntry,type FaqTopic} from '@/lib/faq-center';
import type {GeoDraftLocale} from '@/lib/geo-draft-quality';
import {selectCompactFaqPreview} from '@/lib/compact-faq-preview';
import styles from './FaqExplorer.module.css';
import {consultationLabel,consultationPath} from '@/lib/concise-public-text';

export default function FaqExplorer({entries,lang,compact=false,initialTopic='all',hubHref,distinctDefaultAnswers=false}:{entries:FaqEntry[];lang:GeoDraftLocale;compact?:boolean;initialTopic?:FaqTopic|'all';hubHref?:string;distinctDefaultAnswers?:boolean}){
 const t=faqLabels[lang], [query,setQuery]=useState(''),[category,setCategory]=useState<FaqTopic|'all'>(initialTopic),[limit,setLimit]=useState(compact?6:12);
 const pageSize=compact?6:12;
 const filtered=useMemo(()=>filterFaqs(entries,query,category),[entries,query,category]);
 const preview=selectCompactFaqPreview(filtered,limit,compact&&distinctDefaultAnswers&&!query.trim()&&category===initialTopic);
 const visible=new Set(preview.map(x=>x.id));
 useEffect(()=>{
  if(compact)return;
  const openHash=()=>{
   const id=window.location.hash.slice(1),index=entries.findIndex(e=>e.id===id);
   if(index<0)return;
   setCategory('all');setQuery('');setLimit(v=>Math.max(v,index+1));
   requestAnimationFrame(()=>{const node=document.getElementById(id) as HTMLDetailsElement|null;if(node){node.open=true;node.scrollIntoView({block:'start'});}});
  };
  openHash();window.addEventListener('hashchange',openHash);return ()=>window.removeEventListener('hashchange',openHash);
 },[entries,compact]);
 function choose(next: FaqTopic|'all'){setCategory(next);setLimit(pageSize)}
 return <div className={styles.explorer}>
  <div className={styles.controls}>
   <div className={styles.search}>
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
    <input type="search" aria-label={t.search} placeholder={t.search} value={query} onChange={e=>{setQuery(e.target.value);setLimit(pageSize)}}/>
    {query&&<button type="button" aria-label={t.clear} onClick={()=>{setQuery('');setLimit(pageSize)}}>×</button>}
   </div>
   <div className={styles.categories} aria-label={t.title}>
    <button type="button" aria-pressed={category==='all'} onClick={()=>choose('all')}>{t.all} <span>{entries.length}</span></button>
    {faqTopics.filter(k=>entries.some(e=>e.topic===k)).map(k=><button key={k} type="button" aria-pressed={category===k} onClick={()=>choose(k)}>{t.categories[k]} <span>{entries.filter(e=>e.topic===k).length}</span></button>)}
   </div>
  </div>
  <p className={styles.result} role="status">{filtered.length} {t.count}</p>
  {!filtered.length&&<div className={styles.empty}>{t.none}<button type="button" onClick={()=>{setQuery('');choose('all')}}>{t.clear}</button></div>}
  <div className={styles.questions}>
   {(compact?preview:entries).map(e=><details className={styles.question} key={e.id} id={e.id} hidden={!visible.has(e.id)} style={{order:(compact?preview:filtered).findIndex(x=>x.id===e.id)}}><summary><span><small>{t.categories[e.topic]}</small>{e.q}</span><span aria-hidden="true" className={styles.plus}/></summary><div className={styles.answer}><p data-faq-answer>{e.a}</p><a className={styles.consult} href={consultationPath[lang]}>{consultationLabel[lang]}</a>{entries.some(other=>other.id!==e.id&&other.topic===e.topic)&&<div className={styles.related}><strong>{t.related}</strong>{entries.filter(other=>other.id!==e.id&&other.topic===e.topic).slice(0,2).map(other=><a key={other.id} href={(compact&&hubHref?hubHref:'')+'#'+other.id}>{other.q}</a>)}</div>}</div></details>)}
  </div>
  {!compact&&filtered.length>limit&&<button type="button" className={styles.more} onClick={()=>setLimit(v=>v+12)}>{t.more} ({Math.min(12,filtered.length-limit)})</button>}
  {compact&&hubHref&&<a className={styles.hubLink} href={hubHref}>{t.viewAll} ({entries.length})</a>}
 </div>;
}
