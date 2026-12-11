import {NextRequest,NextResponse} from 'next/server';
import {timingSafeEqual} from 'node:crypto';
import {getSupabaseCredentials} from '@/lib/storage-mode';
const policy=require('@/lib/geo-skill-decision.cjs');
export const dynamic='force-dynamic';
function authorized(req:NextRequest){
 const a=Buffer.from(req.headers.get('x-admin-secret')||''),b=Buffer.from(process.env.ADMIN_SECRET||'');
 return b.length>0&&a.length===b.length&&timingSafeEqual(a,b);
}
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
async function store(path:string,init:RequestInit={}){
 const c=getSupabaseCredentials();if(!c)throw Error('storage_unavailable');
 return fetch(c.url+'/rest/v1/audit_logs'+path,{...init,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000),headers:{apikey:c.key,Authorization:'Bearer '+c.key,'Content-Type':'application/json',...init.headers}});
}
async function read(){
 const [worker,decisions]=await Promise.all([
  store('?select=entity_id,created_at,metadata&action=eq.geo_external_worker_summary&order=created_at.desc&limit=1'),
  store('?select=id,entity_id,entity_type,actor,action,created_at,metadata&action=eq.'+policy.ACTION+'&order=created_at.desc&limit=100')
 ]);
 if(!worker.ok||!decisions.ok)throw Error('read_unavailable');
 const rows=await worker.json();if(!Array.isArray(rows)||rows.length>1)throw Error('worker_receipt_invalid');
 const proposal=policy.inspect(rows[0]),history=policy.history(await decisions.json());
 return {status:'available',proposal,history,allowed:policy.allowed(proposal,history)};
}
export async function GET(req:NextRequest){
 if(!authorized(req))return reply({error:'unauthorized'},401);
 try{return reply(await read());}catch{return reply({error:'skill_development_unavailable'},503);}
}
export async function POST(req:NextRequest){
 if(!authorized(req))return reply({error:'unauthorized'},401);
 try{
  const raw=await req.text();if(raw.length>1000)return reply({error:'request_too_large'},413);
  let body;try{body=JSON.parse(raw);}catch{return reply({error:'invalid_request'},422);}
  const current=await read(),record=policy.makeRecord(current.proposal,current.history,body);
  if(!record)return reply({error:'decision_not_allowed_reload'},409);
  const write=await store('',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(record)});
  if(write.status===409)return reply({error:'decision_already_recorded_reload'},409);
  if(!write.ok)return reply({error:'decision_write_not_confirmed_reload'},503);
  const rows=await write.json();
  if(!Array.isArray(rows)||rows.length!==1||rows[0].id!==record.id)return reply({error:'decision_write_not_confirmed_reload'},503);
  const result=await read();
  if(!result.history.some((r:any)=>r.id===record.id&&r.decision===record.metadata.decision))return reply({error:'decision_readback_not_confirmed_reload'},503);
  return reply(result,201);
 }catch{return reply({error:'decision_not_confirmed_reload'},503);}
}
