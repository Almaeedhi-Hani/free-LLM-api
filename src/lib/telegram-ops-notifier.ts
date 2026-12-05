import {getSupabaseCredentials} from '@/lib/storage-mode';
import {getContent} from '@/lib/content-store';
import {reviewNotificationCandidates,type ReviewButton} from '@/lib/telegram-ops-advanced';
import {buildPublishedLinks} from '@/lib/published-links';
import {runPostPublicationAudit} from '@/lib/telegram-ops-advanced-evidence';
const core=require('./telegram-ops-core.cjs') as {config:(env:NodeJS.ProcessEnv)=>{token:string;secret:string;chat:string;owner:string}|null;render:(cmd:string,d:Record<string,unknown>)=>string;chunks:(text:string)=>string[];reconcileReviewWebhook:(cfg:{token:string;secret:string;chat:string;owner:string},username:string,api:(method:string,body:object)=>Promise<unknown>)=>Promise<string>};
const phase=require('./telegram-ops-phase2.cjs') as {dailyKey:(now:string)=>string|null;alerts:(d:Record<string,unknown>)=>{key:string;text:string}[];healthText:(d:Record<string,unknown>)=>string};
const opsStatusLabels:Record<string,string>={translation_fields_invalid:'حقول ناقصة أو غير مطابقة',translation_slot_missing:'لم يرجع النموذج ترجمة لهذا العنصر',deferred_without_inference:'مؤجل دون إرسال طلب للنموذج',audit_verdict_missing:'لم يرجع النموذج حكمًا لهذا العنصر',agent_task_binding_failed:'تعذر تمرير نص المهمة كاملًا',agent_skill_result_missing:'لم يتأكد تحميل المهارة',model_output_truncated:'تجاوز الرد حد المخرجات',translation_numeric_mismatch:'اختلاف الأرقام',translation_locale_mismatch:'لغة غير مطابقة',translation_source_policy:'مخالفة سياسة المصادر',translation_editorial_schema:'بنية تحريرية غير مطابقة',translation_faq_quality:'جودة السؤال أو الإجابة غير مطابقة',translation_question_revision:'تعارض تعديل السؤال الأصلي',translation_duplicate:'ترجمة مكررة',translation_validation_error:'تعذر فحص الترجمة',translation_prompt_budget:'المحتوى يتجاوز حجم الطلب الآمن',opencode_startup_timeout:'انتهت مهلة بدء OpenCode؛ تفعيل المسار الاحتياطي',provider_preflight_timeout:'انتهت مهلة فحص حصة المزود',opencode_busy:'جلسة OpenCode قيد التشغيل',opencode_runtime_unverified:'بيئة OpenCode غير مؤكدة',opencode_runtime_error:'تعذر تشغيل OpenCode',opencode_no_result:'لم يرجع الوكيل نتيجة',agent_request_budget:'بلغ الوكيل حد الطلبات',free_tool_model_unavailable:'لا يوجد نموذج مجاني يدعم الأدوات',saved_partial_audit:'حُفظ فحص جزئي',saved_skill_audit:'حُفظ الفحص بالمهارات',audit_unavailable:'تعذر الفحص',already_checked:'سبق فحص الدورة',nothing_due:'لا توجد مهام مستحقة',translations_saved:'حُفظت ترجمات',translation_unavailable:'تعذرت الترجمة',save_conflict:'تعارض إصدار المحتوى',save_conflict_or_unavailable:'تعذر الحفظ أو تعارض الإصدار',save_unconfirmed:'لم يتأكد الحفظ',source_policy_unavailable:'تعذر التحقق من سياسة المصادر',repair_proposals:'وصلت مقترحات',proposed:'نتائج صالحة',partial_proposals:'نتائج جزئية',no_usable_proposals:'استجابة بلا نتائج صالحة',repair_skill_or_prompt_unavailable:'تعذر إعداد الطلب ضمن الحد الآمن',rate_limited:'حد الطلبات أو التوكنات',http_413:'حجم الطلب أكبر من المسموح',quota_exhausted:'نفدت الحصة',provider_quota_cooldown:'انتظار استعادة الحصة',verified_daily_budget_missing:'الحصة المجانية غير مؤكدة',provider_unavailable:'المزود غير متاح',provider_deadline:'انتهت مهلة المعالجة',timeout:'انتهت مهلة الطلب',account_catalog_or_request_unavailable:'تعذر قراءة الحساب أو النموذج',openrouter_completion_timeout:'انتهت مهلة توليد OpenRouter',openrouter_completion_unavailable:'تعذر الاتصال أثناء توليد OpenRouter',openrouter_response_timeout:'انتهت مهلة قراءة استجابة OpenRouter',openrouter_response_unavailable:'تعذرت قراءة استجابة OpenRouter',openrouter_deadline_before_inference:'انتهت المهلة قبل إرسال طلب النموذج',openrouter_output_truncated:'تجاوز الرد حد المخرجات',openrouter_empty_completion:'أعاد OpenRouter ردًا فارغًا',openrouter_output_filtered:'تم حجب المخرجات',openrouter_key_timeout:'انتهت مهلة فحص حساب OpenRouter',openrouter_models_timeout:'انتهت مهلة قراءة قائمة النماذج',daily_quota_unverified:'الحصة اليومية للحساب غير مؤكدة',agent_output_truncated:'تجاوز رد الوكيل حد المخرجات',agent_empty_completion:'أعاد نموذج الوكيل ردًا فارغًا',agent_output_filtered:'تم حجب رد الوكيل',free_model_unavailable:'لا يوجد نموذج مجاني متاح',reserve_protected:'حماية الاحتياطي',invalid_model_response:'استجابة غير مطابقة',auth_error:'تعذر المصادقة',model_unavailable:'النموذج غير متاح',monitor_unavailable:'تعذر مراقبة الحصة'};
Object.assign(opsStatusLabels,{atomic_quota_disabled:'الحجز الذري غير مفعّل',quota_scope_unverified:'نطاق الحصة المشتركة غير مؤكد',quota_evidence_unavailable:'دليل الحصة غير صالح أو غير مكتمل',credential_mismatch:'المفتاح لا يطابق بيئة التشغيل',reserve_protected_rpd:'حماية الاحتياطي اليومي',reserve_protected_rpm:'حماية حد الطلبات في الدقيقة',reserve_protected_tpm:'حماية حد التوكنات في الدقيقة',token_count_unverified:'تعذر تأكيد عدد توكنات المدخلات',free_project_unverified:'لم يتأكد المشروع المجاني',quota_storage_unavailable:'تعذر حجز الحصة في قاعدة البيانات'});
const opsStatus=(value:unknown)=>typeof value==='string'?(opsStatusLabels[value]||value.slice(0,85)):'غير مؤكد';
function attemptSummary(value:unknown){
 if(!Array.isArray(value)||!value.length)return 'لا توجد محاولة مؤكدة';
 return Array.from(new Set(value.filter(a=>a&&typeof a.provider==='string'&&typeof a.result==='string').map(a=>a.provider+(a.engine==='opencode_agent'?' [OpenCode]':a.engine==='direct_api'?' [API]':'')+': '+opsStatus(a.result)+(a.engine==='opencode_agent'&&Number.isInteger(a.skill_calls)?' (مهارات: '+a.skill_calls+')':'')))).slice(0,10).join('، ')||'غير مؤكد';
}
type Row=Record<string,unknown>;
const repo='https://api.github.com/repos/Almaeedhi-Hani/free-LLM-api';
export function telegramPhase2Enabled(){return process.env.TELEGRAM_OPS_PHASE2_ENABLED==='true';}
async function github(path:string){
 const token=process.env.V3_GITHUB_DISPATCH_TOKEN||process.env.AUTODEV_GITHUB_TOKEN||process.env.GITHUB_DISPATCH_TOKEN;
 if(!token)return null;
 try{const r=await fetch(repo+path,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(4500),redirect:'error',cache:'no-store'});return r.ok?await r.json():null;}catch{return null;}
}
export async function watchdogSnapshot(){
 const [runs,issues]=await Promise.all([github('/actions/workflows/v3-phase2-safety-monitor.yml/runs?event=workflow_dispatch&status=completed&branch=main&per_page=1'),github('/issues?state=open&labels=watchdog&per_page=100')]);
 const run=runs?.workflow_runs?.[0];
 return {watchdog:run?{status:run.conclusion,finished_at:run.updated_at}:null,watchdogIssues:Array.isArray(issues)?issues.filter(x=>!x.pull_request).map(x=>({number:x.number,created_at:x.created_at})):null};
}
export function healthText(d:Record<string,unknown>){return phase.healthText(d);}
async function rows(path:string):Promise<Row[]|null>{
 try{const cfg=getSupabaseCredentials();if(!cfg)return null;
 const r=await fetch(cfg.url+'/rest/v1/'+path,{headers:{apikey:cfg.key,Authorization:'Bearer '+cfg.key},signal:AbortSignal.timeout(4500),redirect:'error',cache:'no-store'});if(!r.ok)return null;const j=await r.json();return Array.isArray(j)?j:null;}catch{return null;}
}
async function geminiQuotaText(now:string){
 const formatter=require('./geo-gemini-quota-report.cjs') as {report:(input:{enabled:boolean;groups:Row[]|null;attempts:Row[]|null;observations:Row[]|null;now:number})=>string};
 const enabled=process.env.GEO_GEMINI_ATOMIC_QUOTA_ENABLED==='true';
 const since=encodeURIComponent(new Date(Date.parse(now)-26*3600000).toISOString());
 const [observations,groups,attempts]=await Promise.all([
  rows('audit_logs?select=created_at,metadata&action=eq.provider_usage_response&entity_type=eq.external_provider&entity_id=eq.gemini&created_at=gte.'+since+'&order=created_at.desc&limit=1000'),
  enabled?rows('geo_gemini_quota_groups?select=quota_group,models,enabled,free_verified,exclusive_usage_verified,verified_at,expires_at,rpd,baseline_day,baseline_requests,baseline_at,cooldown_until&project_id=eq.gen-lang-client-0708117494&limit=100'):Promise.resolve(null),
  enabled?rows('geo_gemini_quota_reservations?select=quota_group,reserved_at&project_id=eq.gen-lang-client-0708117494&reserved_at=gte.'+since+'&limit=1000'):Promise.resolve(null)
 ]);
 return formatter.report({enabled,observations,groups,attempts,now:Date.parse(now)});
}
async function snapshot(now:string){
 const d:Record<string,unknown>={now};
 await Promise.all([
  rows('analysis_runs?select=status,finished_at&run_type=eq.radar&order=started_at.desc&limit=1').then(x=>{d.radar=x?.[0]??null;}),
  rows('gsc_sync_day_outcomes?select=status,checked_at,metric_date,rows_fetched&order=metric_date.desc,checked_at.desc&limit=1&property=eq.'+encodeURIComponent(process.env.GSC_PROPERTY_URL||'https://free-llm-api-1-didl.onrender.com/')+'').then(x=>{d.gsc=x?.[0]??null;}),
  rows('geo_publication_events?select=status,published_at&order=published_at.desc&limit=1').then(x=>{d.publication=x?.[0]??null;}),
  rows('impact_ai_observations?select=verification_status,observed_at&order=observed_at.desc&limit=1').then(x=>{d.ai=x?.[0]??null;}),
  rows('weekly_reports?select=week_key,verified_at&order=week_key.desc&limit=1').then(x=>{d.weekly=x?.[0]??null;}),
  rows('opportunities?select=title&status=in.(new,triaged,planned)&order=score.desc&limit=8').then(x=>{d.opportunities=x;}),
  watchdogSnapshot().then(x=>Object.assign(d,x)),
  (async()=>{try{if(!getSupabaseCredentials())throw Error('unavailable');const c=await getContent();d.geo=c.agent;d.pending=c.drafts.filter(x=>x.status==='pending').length+c.editorialItems.filter(x=>x.status==='pending').length;d.publishedCount=buildPublishedLinks(c.editorialItems,c.faqs).length;}catch{d.geo=null;d.pending=null;d.publishedCount=null;}})()
 ]);
 return d;
}
async function ledger(path:string,method:string,body?:object,prefer?:string){
 const cfg=getSupabaseCredentials();if(!cfg)throw Error('telegram_ledger_unavailable');
 const r=await fetch(cfg.url+'/rest/v1/telegram_ops_deliveries'+path,{method,headers:{apikey:cfg.key,Authorization:'Bearer '+cfg.key,'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(4000),redirect:'error',cache:'no-store'});
 if(!r.ok)throw Error('telegram_ledger_http_'+r.status);
 return r.status===204?null:await r.json();
}
export async function claimDelivery(key:string,kind:'daily'|'alert'|'command'){
 const result=await ledger('?on_conflict=delivery_key','POST',{delivery_key:key,kind},'resolution=ignore-duplicates,return=representation');
 if(!Array.isArray(result))throw Error('telegram_claim_unverified');
 return result.length===1&&result[0].delivery_key===key;
}
export async function markDelivery(key:string,state:'sent'|'uncertain',id?:number){
 const result=await ledger('?delivery_key=eq.'+encodeURIComponent(key),'PATCH',{state,...(state==='sent'?{sent_at:new Date().toISOString(),...(id?{telegram_message_id:id}:{})}:{})},'return=representation');
 if(!Array.isArray(result)||result.length!==1||result[0].state!==state)throw Error('telegram_delivery_readback_unverified');
}
async function sendOne(cfg:NonNullable<ReturnType<typeof core.config>>,message:string,inline?:ReviewButton[][]){
 const r=await fetch('https://api.telegram.org/bot'+cfg.token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:cfg.chat,text:message.slice(0,3800),link_preview_options:{is_disabled:true},...(inline?.length?{reply_markup:{inline_keyboard:inline}}:{})}),signal:AbortSignal.timeout(5000),redirect:'error',cache:'no-store'});
 const j=await r.json();if(!r.ok||j?.ok!==true||String(j.result?.chat?.id)!==cfg.chat||!Number.isSafeInteger(j.result?.message_id))throw Error('telegram_delivery_unconfirmed');return Number(j.result.message_id);
}
async function reconcileReviewSubscription(cfg:NonNullable<ReturnType<typeof core.config>>,now:string){
 if(process.env.TELEGRAM_OPS_ADVANCED_ENABLED!=='true')return 'disabled';
 const key='webhook-check:'+now.slice(0,10);
 try{
  if(!await claimDelivery(key,'command'))return 'already_checked';
  const status=await core.reconcileReviewWebhook(cfg,process.env.TELEGRAM_BOT_USERNAME||'',async(method,body)=>{
   const r=await fetch('https://api.telegram.org/bot'+cfg.token+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(4500),redirect:'error',cache:'no-store'});
   const j=await r.json();if(!r.ok||j?.ok!==true)throw Error('telegram_request_failed');return j.result;
  });
  await markDelivery(key,status==='verified'||status==='repaired_verified'?'sent':'uncertain');
  return status;
 }catch{return 'subscription_unverified';}
}
export async function runTelegramTick(now:string,reviewEvidence:Record<string,unknown>={status:'owned_by_central_tick'},storedAudit?:Awaited<ReturnType<typeof runPostPublicationAudit>>){
 if(!telegramPhase2Enabled())return {status:'disabled'};
 const cfg=core.config(process.env);if(!cfg)return {status:'configuration_incomplete'};
 const subscription=reconcileReviewSubscription(cfg,now);
 const d=await snapshot(now);
 const since=new Date(Date.parse(now)-3*3600000).toISOString();
 const day=phase.dailyKey(now);
 const candidates:{key:string;kind:'daily'|'alert';text:string;inline_keyboard?:ReviewButton[][]}[]=[...(day?[{key:day,kind:'daily' as const,text:'الإحاطة اليومية\n'+core.render('/brief',{...d,healthSummary:phase.healthText(d)})}]:[]),...phase.alerts(d).map(x=>({...x,kind:'alert' as const}))];
 if(reviewEvidence.status==='saved_verified'||reviewEvidence.status==='unverified'){
  const [editorial,faq]=await Promise.all(['geo_publication_events','geo_faq_publication_events'].map((table,i)=>rows(table+'?select='+ (i?'id,after_draft,published_faq':'id,language,after_item')+'&status=eq.published&rolled_back_at=is.null&published_at=gte.'+encodeURIComponent(since)+'&order=id.asc&limit=1000')));
  const complete=editorial!==null&&faq!==null&&editorial.length<1000&&faq.length<1000;
  const known=complete?String(editorial!.length+faq!.length):'غير مؤكد';
  if(complete){
   const entries=[...editorial!.map(x=>({lang:x.language,body:(x.after_item as Row|null)?.body})),...faq!.map(x=>({lang:(x.after_draft as Row|null)?.lang,body:(x.published_faq as Row|null)?.a}))];
   const counts={ar:0,en:0,zh:0,unknown:0};let flags=0,empty=0;const seen=new Map<string,number>();
   for(const e of entries){const lang=e.lang==='ar'||e.lang==='en'||e.lang==='zh'?e.lang:'unknown';counts[lang]++;const body=typeof e.body==='string'?e.body.trim():'';if(!body){empty++;continue;}if(lang==='ar'&&!/[ء-ي]/.test(body)||lang==='zh'&&!/[一-龥]/.test(body)||lang==='en'&&!/[A-Za-z]/.test(body))flags++;const key=lang+':'+body.toLowerCase();seen.set(key,(seen.get(key)||0)+1);}
   const duplicates=Array.from(seen.values()).filter(v=>v>1).reduce((a,b)=>a+b,0);
   candidates.push({key:'geo-post-publication-audit:'+now.slice(0,13),kind:'alert',text:'📊 فحص أولي بعد النشر (آخر 3 ساعات)\nالسجلات: '+entries.length+' | عربي: '+counts.ar+' | إنجليزي: '+counts.en+' | صيني: '+counts.zh+'\nلغة غير مسجلة: '+counts.unknown+' | اشتباه لغة: '+flags+' | نص فارغ: '+empty+' | تكرار مطابق: '+duplicates+'\nهذا فحص آلي أولي للسجلات، وليس تحققاً من الحقائق أو ظهور الصفحات. الإصلاح الدلالي غير مؤكد.'});
  }
  const n=(v:unknown)=>typeof v==='number'?String(v):'غير مؤكد';
  const providerNames=(v:unknown)=>Array.isArray(v)?v.filter(x=>['groq','gemini','openrouter'].includes(x)).join('، ')||'لا يوجد':'غير مؤكد';
  const repairReason=typeof reviewEvidence.repair_status==='string'?reviewEvidence.repair_status:'unknown';
  const reasonLabels:Record<string,string>={no_source_backed_repair:'لا توجد مقتطفات مصدر متاحة',repair_credential_missing:'لا توجد مفاتيح مزودين في بيئة التشغيل',catalog_exact_repair:'إصلاح من الكتالوج المعتمد','blocked:free_account_confirmation_missing':'لم يؤكد إعداد الحساب المجاني', 'blocked:verified_daily_budget_missing':'تعذر إثبات الحصة اليومية المتاحة', 'blocked:repair_skill_or_prompt_unavailable':'تعذر تحميل المهارات أو تجهيز الطلب', 'repair_proposals:proposed':'وصلت مقترحات إعادة صياغة وفق المهارات', 'repair_proposals:no_usable_proposals':'لم يُرجع المزود مقترحات صالحة'};
  candidates.push({key:'geo-review-progress:'+now.slice(0,13),kind:'alert',text:'📊 معالجة مسودات GEO\n'+(reviewEvidence.status==='saved_verified'?'تم حفظ الفحص والتحقق منه':'تعذر تأكيد حفظ الفحص')+'\nفُحصت: '+n(reviewEvidence.processed)+' | أُصلحت: '+n(reviewEvidence.repaired)+' | مستوفية للفحص السابق: '+n(reviewEvidence.ready)+'\nمتاحة للإصلاح بأدلة: '+n(reviewEvidence.repair_source_ready)+' | مختارة: '+n(reviewEvidence.repair_selected)+' | طلبات النموذج: '+n(reviewEvidence.repair_requests)+'\nمختارة من الأرشيف: '+(typeof reviewEvidence.archived_selected==='number'?n(reviewEvidence.archived_selected):'غير متاح')+'\nطلبات بحث إصلاح المسودات: '+n(reviewEvidence.repair_search_requests)+' | نتائج المزودين: '+(Array.isArray(reviewEvidence.repair_search_providers)?reviewEvidence.repair_search_providers.join('، ')||'لا يوجد':'غير مؤكد')+'\nحالة الإصلاح: '+(reasonLabels[repairReason]||opsStatus(repairReason.split(':').pop()))+'\nمحاولات النماذج: '+attemptSummary(reviewEvidence.repair_provider_attempts)+'\nالمزودون المهيأون: '+providerNames(reviewEvidence.repair_providers_configured)+' | المؤهلون: '+providerNames(reviewEvidence.repair_providers_eligible)+'\nالمعلقة وقت الفحص: '+n(d.pending)+'\nالنشر المؤكد خلال آخر 3 ساعات: '+known+'\nآلية النشر تعتمد على المهارات؛ عدد المنشور أعلاه من السجل الفعلي.'});
 }
 type CreditBalance={status:string;blocked:boolean;remaining?:number;plan?:number;reserve?:number;renewal?:string|null};
 const searchCredits=require('./provider-search.cjs') as {firecrawlCredits:()=>Promise<CreditBalance>;tavilyCredits:()=>Promise<CreditBalance>};
 const creditPromise=Promise.all([searchCredits.firecrawlCredits(),searchCredits.tavilyCredits()].map(p=>p.catch(():CreditBalance=>({status:'credit_check_unavailable',blocked:true}))));
 const goalProgress=reviewEvidence.goal_progress as {status?:string;active?:number;measurable?:number;linked?:number;legacyLinked?:number;pendingLinked?:number;closed?:number;upgraded?:number;portfolio_saved?:boolean;portfolio_lanes?:Record<string,number>;portfolio?:{reviewed?:number;actionable?:number;awaiting_publication?:number;duplicate_candidates?:number;needs_scope?:number}}|undefined;
 const translation=reviewEvidence.translation as {status?:string;missing?:number;selected?:number;created?:number;requests?:number;legacySameRoute?:number;updated?:number;pending?:number;divergent?:number;remainingMissing?:number;pendingAfter?:number;accepted?:number;rejected?:Record<string,number>;providerAttempts?:unknown}|undefined;
 const audit=storedAudit??await runPostPublicationAudit(now).catch(()=>({status:'audit_unavailable',selected:0,reviewed:0,repaired:0,uncertain:0,remaining:0,requests:0,visible:0,notFound:0,visibilityUnavailable:0,searchRequests:0,searchProviders:[] as string[],searchConfigured:[] as string[],providerAttempts:[] as {provider:string;result:string}[]}));
 const [credit,tavily]=await creditPromise;
 const geminiText=await geminiQuotaText(now).catch(()=> 'Gemini: رصيد الحصة غير مؤكد');
 const balance=(v:CreditBalance)=>typeof v.remaining==='number'?'متبقي '+v.remaining+' من حصة '+v.plan+' | احتياطي '+v.reserve+' | '+(v.blocked?'متوقف: '+v.status:'متاح'):'غير مؤكد ('+v.status+')';
 if(audit.status!=='already_checked'&&audit.status!=='nothing_due'){
  candidates.unshift({key:'geo-post-skill-audit:'+Math.floor(Date.parse(now)/(3*3600000)),kind:'alert',text:'🧠 فحص جودة المحتوى المنشور بالمهارات\nالحالة: '+opsStatus(audit.status)+'\nمختارة: '+audit.selected+' | نتائج النموذج: '+audit.reviewed+' | إصلاح محفوظ: '+audit.repaired+'\nغير محسومة: '+audit.uncertain+' | متبقية للفحص: '+audit.remaining+' | طلبات: '+audit.requests+'\nمحاولات نماذج الفحص: '+attemptSummary(audit.providerAttempts)+'\nوجود النص في HTML قبل الإصلاح: '+audit.visible+' | لم يظهر المقتطف: '+audit.notFound+' | تعذر الفحص: '+audit.visibilityUnavailable+'\nمزودو البحث المهيأون: '+(audit.searchConfigured.join('، ')||'لا يوجد')+'\nطلبات البحث: '+audit.searchRequests+' | النتائج: '+(audit.searchProviders.join('، ')||'لم تتم محاولة البحث')+'\nFirecrawl: '+balance(credit)+'\nTavily: '+balance(tavily)+'\n'+geminiText+(translation?'\nالترجمة: '+opsStatus(translation.status)+' | نسخ ناقصة وقت التخطيط: '+(translation.missing??'غير مؤكد')+' | مختارة: '+(translation.selected??0)+' | مسودات ترجمة محفوظة: '+(translation.created??0)+' | طلبات: '+(translation.requests??0)+' | تحديثات: '+(translation.updated??0)+'\nالناقص بعد الحفظ: '+(translation.remainingMissing??'غير مؤكد')+' | بانتظار النشر: '+(translation.pendingAfter??'غير مؤكد')+' | نتائج مقبولة: '+(translation.accepted??'غير مؤكد')+'\nأسباب رفض الترجمات: '+(Object.entries(translation.rejected||{}).map(([k,v])=>opsStatus(k)+': '+v).join('، ')||'لا توجد أسباب مسجلة')+'\nمحاولات الترجمة: '+attemptSummary(translation.providerAttempts):'')+(goalProgress?'\nالأهداف: '+(goalProgress.status==='checked'?'تمت المطابقة مع سجل النشر':'تعذر تأكيد المطابقة')+' | مفتوحة وقت الفحص: '+(goalProgress.active??'غير مؤكد')+' | مرتبطة بنشر موثق: '+(goalProgress.linked??'غير مؤكد')+' | تقدم دون معيار إغلاق: '+(goalProgress.legacyLinked??'غير مؤكد')+' | أُغلقت بدليل: '+(goalProgress.closed??0)+(goalProgress.portfolio?'\nذاكرة التعلم: مراجعة '+(goalProgress.portfolio.reviewed??0)+' | قابلة للتنفيذ: '+(goalProgress.portfolio.actionable??0)+' | انتظار النشر: '+(goalProgress.portfolio.awaiting_publication??0)+' | تشابه مرشح: '+(goalProgress.portfolio.duplicate_candidates??0)+' | تحتاج تحديد نطاق: '+(goalProgress.portfolio.needs_scope??0)+' | أضيف معيار: '+(goalProgress.upgraded??0)+' | حفظ التصنيف: '+(goalProgress.portfolio_saved?'مؤكد':'غير مؤكد'):'')+(goalProgress.portfolio_lanes?'\nمسارات مراجعة الأهداف القديمة: محتوى محدد '+(goalProgress.portfolio_lanes.explicit_page_copy??0)+' | بحث وتحقق '+(goalProgress.portfolio_lanes.research_verification??0)+' | قياس أداء '+(goalProgress.portfolio_lanes.performance_measurement??0)+' | تقنية '+(goalProgress.portfolio_lanes.technical_review??0)+' | تحديد محتوى '+(goalProgress.portfolio_lanes.publication_scope_review??0)+' | تحديد يدوي '+(goalProgress.portfolio_lanes.manual_scope??0):''):'')+'\nتقييم بالمهارات والمقتطفات؛ ليس تحققاً مستقلاً من الحقائق أو الفهرسة.'});
 }
 // Reuse the existing signed tick and delivery ledger, no new schedule.
 if(process.env.TELEGRAM_OPS_ADVANCED_ENABLED==='true'){
  try{
   const reviews=await reviewNotificationCandidates();
   if(reviews.length){
    const keys=reviews.map(x=>'"'+x.key+'"').join(',');
    const known=await ledger('?select=delivery_key&delivery_key=in.'+encodeURIComponent('('+keys+')'),'GET');
    if(!Array.isArray(known))throw Error('review_ledger_unverified');
    const seen=new Set(known.map(x=>x.delivery_key));
    const next=reviews.find(x=>!seen.has(x.key));
    if(next)candidates.push({...next,kind:'alert'});
   }
  }catch{/* Fail closed for review delivery; preserve existing alerts. */}
 }
 if(!candidates.length)return {status:'no_alerts',sent:0,review_evidence:reviewEvidence,review_subscription:await subscription};
 // One read of bounded candidate keys, then atomic claims to handle concurrent invocations.
 const keys=candidates.slice(0,105).map(x=>'"'+x.key+'"').join(',');
 const known=await ledger('?select=delivery_key&delivery_key=in.'+encodeURIComponent('('+keys+')'),'GET');
 if(!Array.isArray(known))throw Error('telegram_ledger_readback_unverified');
 const seen=new Set(known.map(x=>x.delivery_key));
 let sent=0,uncertain=0;
 for(const item of candidates.filter(x=>!seen.has(x.key)).slice(0,4)){
  if(!await claimDelivery(item.key,item.kind))continue;
  try{const id=await sendOne(cfg,item.text,item.inline_keyboard);await markDelivery(item.key,'sent',id);sent++;}
  catch{uncertain++;try{await markDelivery(item.key,'uncertain');}catch{}}
 }
 return {status:uncertain?'delivery_uncertain':'checked',sent,uncertain,review_evidence:reviewEvidence,review_subscription:await subscription};
}
