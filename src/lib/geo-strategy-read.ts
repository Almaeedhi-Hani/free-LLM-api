import {getSupabaseCredentials} from '@/lib/storage-mode';
export async function readStrategy(){
 try{
  const cfg=getSupabaseCredentials();if(!cfg)return null;
  const r=await fetch(cfg.url+'/rest/v1/audit_logs?select=entity_id,created_at,metadata&action=eq.geo_external_worker_summary&order=created_at.desc&limit=1',{headers:{apikey:cfg.key,Authorization:'Bearer '+cfg.key},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
  if(!r.ok)return null;
  const rows=await r.json();const row=Array.isArray(rows)&&rows.length===1?rows[0]:null;
  const s=row?.metadata?.review?.strategy_learning;
  const t=Date.parse(row?.entity_id),at=Date.parse(row?.created_at),now=Date.now();
  if(s?.version!==1||s.slot!==row.entity_id||!Number.isFinite(t)||!Number.isFinite(at)||at<t||at>=t+10800000||at>now||now-t>7*3600000)return null;
  return s;
 }catch{return null;}
}
