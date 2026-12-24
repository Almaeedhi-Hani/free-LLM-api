/** Keep the first existing question for each identical public answer in the compact default view. */
export function selectCompactFaqPreview<T extends {a:string}>(entries:readonly T[],limit:number,distinct:boolean):T[]{
 if(!distinct)return entries.slice(0,limit);
 const seen=new Set<string>(),out:T[]=[];
 for(const entry of entries){
  if(out.length>=limit)break;
  const answer=entry.a.normalize('NFKC').replace(/\s+/g,' ').trim();
  if(answer&&seen.has(answer))continue;
  if(answer)seen.add(answer);
  out.push(entry);
 }
 return out;
}
