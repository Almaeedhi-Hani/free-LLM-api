"use client";
import {useEffect} from 'react';
export default function LegacyFaqAnchor({anchors,href}:{anchors:string[];href:string}){
 useEffect(()=>{
  const redirect=()=>{
   const id=window.location.hash.slice(1);
   if(id&&anchors.includes(id)&&!document.getElementById(id))window.location.replace(href+'#'+id);
  };
  redirect();window.addEventListener('hashchange',redirect);return ()=>window.removeEventListener('hashchange',redirect);
 },[anchors,href]);
 return null;
}