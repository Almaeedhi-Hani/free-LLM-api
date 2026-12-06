// Bulk operations take an explicit snapshot of the visible published IDs.
export type PublishedBulkAction='review'|'delete';
export function validPublishedIds(value:unknown):value is string[]{
 return Array.isArray(value)&&value.length>0&&value.length<=2000&&value.every(x=>typeof x==='string'&&x.length>0&&x.length<=512)&&new Set(value).size===value.length;
}
export function selectedVisibleIds(visible:readonly string[],selected:readonly string[]){
 const set=new Set(selected);return [...new Set(visible)].filter(id=>set.has(id));
}
export async function runPublishedBatch<T extends {updatedAt:string}>(action:PublishedBulkAction,ids:string[],version:string,write:(patch:Record<string,unknown>,version:string)=>Promise<T>,onSaved:(content:T,completed:number)=>void){
 if(!validPublishedIds(ids)||!version||!['review','delete'].includes(action))throw Error('تحديد غير صالح');
 let completed=0,currentVersion=version;
 // Review is atomic in one versioned write. Deletion deliberately uses the
 // existing per-item archive/exclusion gate; never skip a failed item.
 if(action==='review'){
  const next=await write({markPublishedEditorialBatch:ids},currentVersion);
  completed=ids.length;onSaved(next,completed);return completed;
 }
 for(const id of ids){
  const next=await write({deleteGeoContent:{kind:'editorial',id,publishedOnly:true}},currentVersion);
  currentVersion=next.updatedAt;completed++;onSaved(next,completed);
 }
 return completed;
}
