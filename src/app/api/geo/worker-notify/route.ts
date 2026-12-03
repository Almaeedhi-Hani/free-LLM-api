import {timingSafeEqual} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import {getSupabaseCredentials} from '@/lib/storage-mode';
import {runTelegramTick} from '@/lib/telegram-ops-notifier';
import type {runPostPublicationAudit} from '@/lib/telegram-ops-advanced-evidence';
const {validSlot,receiptId}=require('@/lib/geo-external-worker-contract.cjs') as {validSlot:(s:unknown)=>boolean;receiptId:(s:string,k:string)=>string};
export const dynamic='force-dynamic';
function authorized(req:NextRequest){
 const a=Buffer.from(process.env.GEO_API_KEY||''),b=Buffer.from(req.headers.get('x-geo-api-key')||'');
 return a.length>0&&a.length===b.length&&timingSafeEqual(a,b);
}
const response=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'cache-control':'private, no-store'}});
export async function POST(req:NextRequest){
 if(!authorized(req))return response({error:'unauthorized'},401);
 if(process.env.GEO_EXTERNAL_WORKERS_ENABLED!=='true')return response({error:'external_worker_disabled'},409);
 let body:{slot?:string;run_id?:string};
 try{const raw=await req.text();if(raw.length>512)throw Error('oversized');body=JSON.parse(raw);}catch{return response({error:'invalid_body'},400);}
 if(!body||typeof body.slot!=='string'||!validSlot(body.slot)||typeof body.run_id!=='string'||!/^\d{1,18}$/.test(body.run_id))return response({error:'invalid_slot'},400);
 try{
  const cfg=getSupabaseCredentials();if(!cfg)throw Error('storage');
  const q=new URLSearchParams({id:'eq.'+receiptId(body.slot,'summary'),action:'eq.geo_external_worker_summary',entity_type:'eq.central_slot',entity_id:'eq.'+body.slot,select:'metadata',limit:'1'});
  const r=await fetch(cfg.url+'/rest/v1/audit_logs?'+q,{headers:{apikey:cfg.key,Authorization:'Bearer '+cfg.key},signal:AbortSignal.timeout(8000),cache:'no-store',redirect:'error'});
  if(!r.ok)throw Error('readback');
  const rows=await r.json() as Array<{metadata?:{run_id?:string;review?:Record<string,unknown>;audit?:Awaited<ReturnType<typeof runPostPublicationAudit>>}}>;
  const report=Array.isArray(rows)&&rows.length===1?rows[0].metadata:null;
  if(!report||report.run_id!==body.run_id||!report.review||!report.audit)return response({error:'worker_summary_unverified'},409);
  const result=await runTelegramTick(body.slot,report.review,report.audit);
  // A 200 must not disguise a configured Telegram delivery failure.
  return response({status:result.status},['checked','no_alerts','disabled'].includes(result.status)?200:503);
 }catch{return response({error:'worker_notification_unavailable'},503);}
}
