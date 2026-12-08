// All operations are versioned and only target a snapshot of the visible published records.
export type BulkTarget={kind:'editorial';id:string}|{kind:'faq';question:string};
export type BulkAction='review'|'delete';
export type BulkResult={key:string;status:'saved'|'unconfirmed'|'skipped'};
export type BulkHandler=(action:BulkAction,targets:BulkTarget[],version:string,progress:(results:BulkResult[])=>void,shouldContinue:()=>boolean)=>Promise<BulkResult[]>;
export const targetKey=(t:BulkTarget)=>t.kind==='editorial'?'editorial:'+t.id:'faq:'+t.question;
export function validPublishedTargets(value:unknown):value is BulkTarget[]{
 if(!Array.isArray(value)||!value.length||value.length>2000)return false;
 if(!value.every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===2&&
 ((x.kind==='editorial'&&typeof x.id==='string'&&x.id.length>0&&x.id.length<=512)||
 (x.kind==='faq'&&typeof x.question==='string'&&x.question.length>0&&x.question.length<=4096))))return false;
 return new Set(value.map(targetKey)).size===value.length;
}
export function visibleSelection(visible:readonly string[],selected:readonly string[]){
 const set=new Set(selected);return Array.from(new Set(visible)).filter(key=>set.has(key));
}
export async function runPublishedBatch(action:BulkAction,targets:BulkTarget[],version:string,
 write:(patch:Record<string,unknown>,expected:string)=>Promise<string|null>,
 progress:(results:BulkResult[])=>void=()=>{},shouldContinue:()=>boolean=()=>true):Promise<BulkResult[]>{
 const keys=targets.map(targetKey);
 const results:BulkResult[]=[];
 const finish=(status:BulkResult['status'])=>keys.map(key=>({key,status}));
 if(!validPublishedTargets(targets)||!version||!['review','delete'].includes(action)||!shouldContinue())return finish('skipped');
 if(action==='review'){
  // A single CAS: either the whole review set is confirmed, or none is claimed.
  let next:string|null=null;try{next=await write({markPublishedBatch:targets},version);}catch{}
  const done=finish(next&&next!==version?'saved':'unconfirmed');progress(done);return done;
 }
 let current=version,stopped=false;
 for(let i=0;i<targets.length;i++){
  const key=keys[i];
  if(stopped||!shouldContinue()){stopped=true;results.push({key,status:'skipped'});}
  else{
   let next:string|null=null;
   // Use the existing persistent archive/exclusion gate for EVERY deletion.
   try{next=await write({deleteGeoContent:{...targets[i],publishedOnly:true}},current);}catch{}
   if(next&&next!==current){current=next;results.push({key,status:'saved'});}
   else{stopped=true;results.push({key,status:'unconfirmed'});}
  }
  progress([...results]);
 }
 return results;
}
