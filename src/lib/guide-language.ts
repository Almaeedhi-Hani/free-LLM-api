// Only switch to a published localized guide, using the same inventory
// passed by the server to both desktop and mobile navigation.
export function guideLanguageUnavailable(pathname:string,lang:string,current:string,guideLocales?:Record<string,string[]>):boolean{
 if(lang===current)return false;
 const path=pathname.replace(/^\/(?:ar|en|zh)(?=\/|$)/,'').replace(/\/$/,'')||'/';
 if(path==='/insights')return !Object.values(guideLocales||{}).some(langs=>langs.includes(lang));
 const slug=/^\/insights\/([^/]+)$/.exec(path)?.[1];
 return Boolean(slug&&!guideLocales?.[slug]?.includes(lang));
}
