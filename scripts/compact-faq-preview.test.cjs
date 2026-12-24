const {test}=require('node:test');
const assert=require('node:assert/strict');
const {selectCompactFaqPreview}=require('../.market-handoff-test-build/compact-faq-preview.js');
const rows=Object.freeze([
 {id:'first',a:'تحقّق من ملاحظة الطلب.'},
 {id:'alias',a:' تحقّق من  ملاحظة الطلب. '},
 {id:'register',a:'ابدأ من بوابة الوزارة.'},
 {id:'docs',a:'راجع قائمة المستندات.'},
]);
test('default preview promotes the next distinct existing answer without changing IDs',()=>{
 assert.deepEqual(selectCompactFaqPreview(rows,3,true),[rows[0],rows[2],rows[3]]);
 assert.deepEqual(selectCompactFaqPreview(rows,8,true),[rows[0],rows[2],rows[3]]);
 assert.deepEqual(selectCompactFaqPreview(rows,0,true),[]);
});
test('search and non-target previews keep ordinary slicing and original records',()=>{
 assert.deepEqual(selectCompactFaqPreview(rows,3,false),rows.slice(0,3));
 assert.equal(rows[1].id,'alias');
});

test('the actual FAQ component restores duplicate-answer matches when searched and preserves hub anchors',()=>{
 const fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
 function load(path,imports){
  const out={};
  const compiled=ts.transpileModule(fs.readFileSync(path,'utf8'),{
   compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}
  }).outputText;
  vm.runInNewContext(compiled,{exports:out,require:(name)=>{
   if(!Object.hasOwn(imports,name))throw Error('Unexpected import: '+name);
   return imports[name];
  }},{filename:path});
  return out;
 }
 // Entry fixtures already have stable IDs and final answers; no authoring or persistence is involved.
 const faq=load('src/lib/faq-center.ts',{'./geo-draft-quality':{},'./publication-anchors':{},'./concise-public-text':{}});
 let cursor=0,state=[];
 const element=(type,props)=>({type,props});
 const Explorer=load('src/components/FaqExplorer.tsx',{
  react:{useEffect(){},useMemo:f=>f(),useState(seed){
   const slot=cursor++;
   if(!(slot in state))state[slot]=seed;
   return [state[slot],next=>{state[slot]=typeof next==='function'?next(state[slot]):next}];
  }},
  'react/jsx-runtime':{jsx:element,jsxs:element},
  '@/lib/faq-center':faq,
  '@/lib/compact-faq-preview':{selectCompactFaqPreview},
  './FaqExplorer.module.css':{},
  '@/lib/concise-public-text':{consultationLabel:{ar:'استشارة'},consultationPath:{ar:'/#contact'}}
 }).default;
 const entries=rows.map((x,i)=>({...x,q:['اختبار ألف','اختبار باء','اختبار جيم','اختبار دال'][i],topic:'registration'}));
 const props={entries,lang:'ar',initialTopic:'registration',compact:true,distinctDefaultAnswers:true,hubHref:'/faq'};
 const render=(p=props)=>{cursor=0;return Explorer(p)};
 function nodes(n,type,result=[]){
  if(Array.isArray(n)){for(const child of n)nodes(child,type,result);}
  else if(n&&typeof n==='object'&&n.props){
   if(n.type===type)result.push(n.props);
   nodes(n.props.children,type,result);
  }
  return result;
 }
 const ids=tree=>nodes(tree,'details').filter(x=>!x.hidden).map(x=>x.id);
 const before=render();
 assert.deepEqual(ids(before),['first','register','docs']);
 assert(nodes(before,'a').some(x=>x.href==='/faq#alias'));
 const handle=nodes(before,'input')[0].onChange;
 handle({target:{value:'اختبار باء'}});
 assert.deepEqual(ids(render()),['alias']);
 handle({target:{value:''}});
 assert.deepEqual(ids(render()),['first','register','docs']);
 state=[];
 assert.deepEqual(ids(render({...props,compact:false,distinctDefaultAnswers:false})),['first','alias','register','docs']);
});
