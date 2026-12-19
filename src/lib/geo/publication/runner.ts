import {getContent} from '../../content-store';
import {translationPublicationIssue} from '../../geo-translation-integrity';
import {editorialPath} from '../../content-impact';
import {editorialPublicationIssues,validateEditorialItem} from '../../editorial-workflow';
import type {EditorialItem} from '../../editorial-types';
import {getCompetitorDomains} from '../../source-policy-store';
import {auditBody} from '../../source-policy';
import {containsRegulatedPublicationCopy} from './official-evidence';
import {publicEditorialFields} from './preflight';
import {assessGeoDraftCopy,faqLocale} from '../../geo-draft-quality';
import {appendPublicationAudit,UNATTRIBUTED_PUBLICATION_ORIGIN} from '../../geo-publication-audit';
import type {PublicationOrigin,AuditPhase} from '../../geo-publication-audit';
import {getAutoPublicationStatus,restCall} from './policy-store';
import type {AutoPublishReport} from './types';

const publishableKinds=new Set(['guide','comparison','home','trust','service','packages']);
const requiresSpecialistReview=(risk:unknown,copy:string)=>
 risk!=='low'||containsRegulatedPublicationCopy(copy);
const unfinished=(x:EditorialItem)=>editorialPublicationIssues(x).length>0;
export async function runGuardedAutoPublishing(dryRun=false,origin:PublicationOrigin=UNATTRIBUTED_PUBLICATION_ORIGIN):Promise<AutoPublishReport>{
 const report:AutoPublishReport={status:'disabled',examined:0,published:0,skipped:0,events:[],message:''};
 const state=await getAutoPublicationStatus();
 if(!state.available)return {...report,status:'storage_unavailable',message:'Publication migration or storage unavailable'};
 if(!state.enabled&&!dryRun)return {...report,status:'disabled',message:'Automatic publication is not enabled'};
 let content;
 try{content=await getContent()}catch{
  return {...report,status:'storage_unavailable',message:'Cannot load saved content'};
 }
 // If the competitor registry is unavailable, source preflight fails closed.
 const competitorDomains=await getCompetitorDomains().catch(()=>null);
 const editorial=(content.editorialItems||[]).filter(e=>e.status==='pending');
 const faqDrafts=(content.drafts||[]).filter(d=>d.status==='pending');
 report.examined=editorial.length+faqDrafts.length;
 // Publish completed language variants before older unrelated copy. No new
 // publication quota or change to the owner's skill-first policy.
 const translationFirst=(a:{translation_source?:unknown},b:{translation_source?:unknown})=>Number(Boolean(b.translation_source))-Number(Boolean(a.translation_source));
 const publishable=editorial.filter(e=>publishableKinds.has(e.kind)).sort((a,b)=>translationFirst(a as typeof a&{translation_source?:unknown},b as typeof b&{translation_source?:unknown}));
 faqDrafts.sort((a,b)=>translationFirst(a as typeof a&{translation_source?:unknown},b as typeof b&{translation_source?:unknown}));
 const editorialCopy=(item:EditorialItem)=>publicEditorialFields(item)+'\n'+[item.h1_suggestion,item.primary_keyword].join('\n');
 const editorialNeedsReview=(item:EditorialItem)=>requiresSpecialistReview(item.risk_level,editorialCopy(item));
 const faqNeedsReview=(draft:(typeof faqDrafts)[number])=>requiresSpecialistReview(draft.risk_level,[draft.q,draft.a].join('\n'));
 if(dryRun){return {...report,status:'dry_run',message:JSON.stringify({pending_editorial:editorial.length,pending_faq:faqDrafts.length,visitor_page_candidates:publishable.length,specialist_review_required:publishable.filter(editorialNeedsReview).length+faqDrafts.filter(faqNeedsReview).length,source_requirement:'skill_first',dry_run_only:true})};}
 if(competitorDomains===null)return {...report,status:'storage_unavailable',message:'Competitor source policy unavailable; no publication attempted'};
 // A legacy RPC cannot receive an unversioned fallback. This read-only
 // handshake keeps deployment safe while the prepared DB migration is pending.
 try{
  const contract=await restCall('rpc/geo_skill_publication_contract_version');
  if(contract!=='skill-first-v1')throw Error('unexpected_publication_contract');
 }catch{return {...report,status:'storage_unavailable',message:'Version-bound publication contract not installed; nothing published'}}
 // One append-only audit trail for both schedulers. RPCs fail closed if
 // their pre-attempt audit cannot be durably saved.
 const audit=async(kind:'editorial'|'faq',itemId:string,phase:AuditPhase,
  result?:string,startedAuditId?:string,publicationEventId?:string)=>
  appendPublicationAudit({kind,itemId,phase,result,origin,startedAuditId,publicationEventId});
 const storageAuditFailure=():AutoPublishReport=>({...report,status:'storage_unavailable',
  message:'Publication audit unavailable; no further publication attempted'});
 const recordSkip=async(kind:'editorial'|'faq',id:string,result:string):Promise<boolean>=>{
  try{await audit(kind,id,'evaluation',result)}catch{return false}
  report.skipped++;
  report.events.push({item_id:id,result});
  return true;
 };
 // Keep the owner-approved skill-first contract and transactional locks.
 // Never retry ambiguous writes or introduce additional publication caps.
 for(const candidate of publishable){
  const linkIssue=translationPublicationIssue(content,'editorial',candidate);
  if(linkIssue){
   if(!(await recordSkip('editorial',candidate.id,linkIssue)))return storageAuditFailure();
   continue;
  }
  if(editorialNeedsReview(candidate)){
   if(!(await recordSkip('editorial',candidate.id,'specialist_review_required')))return storageAuditFailure();
   continue;
  }
  if(['guide','comparison'].includes(candidate.kind)&&candidate.slug&&candidate.slug===candidate.target&&content.editorialItems.some(x=>x.id!==candidate.id&&x.status==='approved'&&x.auto_published===true&&x.lang===candidate.lang&&['guide','comparison'].includes(x.kind)&&x.target===candidate.target&&x.slug===candidate.slug)){
   if(!(await recordSkip('editorial',candidate.id,'existing_route_improvement')))return storageAuditFailure();
   continue;
  }
  const path=editorialPath(candidate);
  if(!path||unfinished(candidate)){
   if(!(await recordSkip('editorial',candidate.id,'requires_finished_visitor_copy')))return storageAuditFailure();
   continue;
  }
  const cited:string[]=[];
  if(auditBody(publicEditorialFields(candidate)+'\n'+(candidate.h1_suggestion||''),competitorDomains).length){
   if(!(await recordSkip('editorial',candidate.id,'competitor_link_in_public_copy')))return storageAuditFailure();continue;
  }
  try{
   validateEditorialItem({...candidate,status:'approved',
    reviewedAt:new Date().toISOString(),approval_method:'automated',
    verified_sources:cited,cited_sources:cited,source_verification:'not_independently_checked'});
  }catch{
   if(!(await recordSkip('editorial',candidate.id,'invalid_publication_structure')))return storageAuditFailure();
   continue;
  }
  let startedAuditId:string;
  try{startedAuditId=await audit('editorial',candidate.id,'rpc_started')}
  catch{return storageAuditFailure()}
  let value:{status?:string;target_path?:string;event_id?:string};
  try{
   value=await restCall('rpc/geo_commit_skill_publication',{
    method:'POST',body:{p_item_id:candidate.id,p_verified_urls:cited,p_claim_proofs:[],p_expected_item:candidate}
   }) as typeof value;
  }catch{
   // The database may have committed even if the network reply was lost.
   try{await audit('editorial',candidate.id,'rpc_result','ambiguous',startedAuditId)}catch{}
   return {...report,status:'error',message:'Publication RPC outcome ambiguous. Reconcile audit and D06; never retry blindly.'};
  }
  const status=value?.status||'ambiguous';
  try{await audit('editorial',candidate.id,'rpc_result',status,startedAuditId,value?.event_id)}
  catch{return {...report,status:'error',message:'Publication result audit missing; reconcile D06 before any retry'}}
  if(status==='ambiguous')
   return {...report,status:'error',message:'Publication RPC confirmation missing; review audit and D06'};
  report.events.push({item_id:candidate.id,result:status,target_path:value.target_path});
  if(status==='published')report.published++;
  else report.skipped++;
  if(['quota_reached','disabled','sensitive_publication_disabled'].includes(status)){
   if(status==='quota_reached')break;
   if(status==='disabled')return {...report,status:'disabled',message:'Publishing was disabled during execution'};
  }
 }
 // FAQ drafts are user-facing content too. Process via a separate atomic
 // service-role RPC with the SAME combined daily quota and rollback snapshots.
 // Do not publish duplicate questions, incomplete answers, or writing notes.
 if(report.events.some(e=>e.result==='quota_reached')){
  return {...report,status:'completed',message:'The daily limit was reached; remaining items stay queued for the next cycle'};
 }
 for(const draft of faqDrafts){
  const linkIssue=translationPublicationIssue(content,'faq',draft);
  if(linkIssue){
   if(!(await recordSkip('faq',String(draft.q||'unknown'),linkIssue)))return storageAuditFailure();
   continue;
  }
  if(faqNeedsReview(draft)){
   if(!(await recordSkip('faq',String(draft.q||'unknown'),'specialist_review_required')))return storageAuditFailure();
   continue;
  }
  if(typeof draft.q!=='string'||typeof draft.a!=='string'||
    draft.q.trim().length<5||draft.a.trim().length<30||!faqLocale(draft)||!assessGeoDraftCopy(draft.q,draft.a).publishable){
   if(!(await recordSkip('faq',String(draft.q||'unknown'),'invalid_faq_structure')))return storageAuditFailure();
   continue;
  }
  if(auditBody(draft.q+'\n'+draft.a,competitorDomains).length){
   if(!(await recordSkip('faq',draft.q,'competitor_link_in_public_copy')))return storageAuditFailure();continue;
  }
  let startedAuditId:string;
  try{startedAuditId=await audit('faq',draft.q,'rpc_started')}
  catch{return storageAuditFailure()}
  let value:{status?:string;target_path?:string;event_id?:string};
  try{
   value=await restCall('rpc/geo_commit_skill_faq',{
    method:'POST',body:{p_question:draft.q,p_expected_draft:draft,p_claim_proofs:[]}
   }) as typeof value;
  }catch{
   try{await audit('faq',draft.q,'rpc_result','ambiguous',startedAuditId)}catch{}
   return {...report,status:'error',message:'FAQ RPC outcome ambiguous. Reconcile audit and D06 before retry.'};
  }
  const status=value?.status||'ambiguous';
  try{await audit('faq',draft.q,'rpc_result',status,startedAuditId,value?.event_id)}
  catch{return {...report,status:'error',message:'FAQ result audit missing; reconcile D06 before retry'}}
  if(status==='ambiguous')
   return {...report,status:'error',message:'FAQ RPC confirmation missing; inspect audit and D06'};
  report.events.push({item_id:draft.q,result:status,target_path:value.target_path});
  if(status==='published')report.published++;
  else report.skipped++;
  if(status==='quota_reached')break;
  if(status==='disabled')return {...report,status:'disabled',message:'Publishing was disabled during execution'};
 }
 return {...report,status:'completed',message:report.published?
  'Published visitor-facing items with source status clearly labeled':
  'No item published; see result codes for details'};
}
