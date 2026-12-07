'use strict';
const {createHash}=require('node:crypto');
const LAW='https://misa.gov.sa/ar/activities/laws-regulations-copy/';
const FAQ='https://misa.gov.sa/ar/frequently-asked-questions/';
const VERSION='owner-guide-consolidation-2026-12-07-v1';
const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const hash=value=>createHash('sha256').update(canonical(value)).digest('hex');
// Every reviewed input is bound to its exact saved version. No fuzzy target
// matching, no execution of draft instructions, no automatic new guide.
const expected={
 'ed-0621d11614935219d9501e01':'be8e256fdb64e2c1478185bd9238363fc8257fca45c7004e677b9f7e937d33ff',
 'ed-2856f767f95e62017d02fcea':'fe3ad6ab476004ef5bd65e6d43118eeefc810016cfad18badad7a9a2eea1118b',
 'ed-2e5dc4044e38739d8060e1d8':'f024e57c9a9d8df553dbbaa18d7e6bc7bb38545cd604496333f6fd1f6cbc9513',
 'ed-323e5490f9b1876bad6d15a8':'260fd99be2c97833d26a908e2693b9f00e4c511e2e6e26b04c48c3227b179771',
 'ed-616fc4995679ab7cd464a24b':'e0d660cacefdb6e31ffffcc05a491631665e72f04f65b96d159666b4909b62ed',
 'ed-7322f9b12cec545e026d84de':'70b8e2e344461da7c54efdf9626e4c34f301b56ea7ecb14ad113d2312219be36',
 'ed-84da7b666645c94c2f2dcca5':'8d48e3c2ffdd10e348591153aac2635aadb02415497edfb48fb08e7787a37cee',
 'ed-85f782ed76422444b8b963ba':'c79b546841ddb397d96d6c75505c6a565c87ce66b5b16bb81a9e98e4b215e2cc',
 'ed-c8f31864983c2a77b5844f6a':'6e7fee984c807dab01f12842038ad6d71bed20a79021c5b21b431dd05f1c2c46',
 'ed-d86e3899fd96bda49fabb493':'ef9f6134415c2dcc7d377fbcf90b3a1c2e7c3ff760f03e029ce63d0aef08cb8e',
 'ed-de79e01be6e596322edf8abd':'e59c4d263820ec185f29144776c330c03ab4ec473d0b6a2b4e815eb6aedfc2c3',
 'ed-df5b9678b2973fd124a023cf':'23c3f4fbaa92d44a30aa7607ecdf278cf6ad9f7378595b4ed34406d823fd2b21'
};
const proofRequirements={
 [LAW]:[
  'يسجل المستثمر الأجنبي لدى الوزارة قبل مباشرة أي استثمار',
  'ولا يسري ذلك على الاستثمارات في الأوراق المالية الخاضعة لأحكام نظام السوق المالية',
  'إصدار سجل تجاري والحصول على التراخيص اللازمة',
  'استبدل نظام الاستثمار المحدث إجراءات الترخيص بالتسجيل',
  'مدرج في قائمة الأنشطة المستثناة'
 ],
 [FAQ]:[
  'تعتمد المستندات المطلوبة على نوع التسجيل والنشاط المختار',
  'البيانات المالية للسنة المالية الأخيرة للشركة الأجنبية',
  'ويُعفى حاملو الإقامة المميزة من تقديم السجل التجاري والبيانات المالية'
 ]
};
const normalized=s=>String(s||'').normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/\s+/g,' ').trim();
function sourceDiagnostics(pages){
 return Object.entries(proofRequirements).map(([url,claims])=>{
  const page=pages?.[url];
  const available=Array.isArray(page)&&page.length>0;
  const missing=claims.map((claim,i)=>available&&page.some(text=>normalized(text).includes(normalized(claim)))?null:i+1).filter(x=>x!==null);
  return {url,available,required:claims.length,matched:claims.length-missing.length,missing};
 });
}
function sourceProof(pages){return sourceDiagnostics(pages).every(x=>x.available&&x.missing.length===0);}
const enBody='The updated Saudi Investment Law replaces the former investment licensing procedure with investment registration. Under Article 7, a foreign investor registers with the Ministry of Investment before undertaking investment within the scope of the Law; securities investments governed by the Capital Market Law are excepted from that registration provision. Following notification that registration is complete, the investor can proceed with commercial registration and the necessary activity-specific approvals. Activities on the excluded-activities list have a separate approval requirement under Article 8. The documents depend on the registration category and the chosen activity. Begin by identifying the proposed activity, investor category and ownership structure, then prepare the documents for that route. Government processing charges and professional advisory services are separate.';
const zhBody='沙特现行投资法以投资登记取代原有投资许可程序。根据第7条，外国投资者在该法适用范围内开展投资前须向投资部登记；受资本市场法管辖的证券投资属于该条登记规定的例外。收到投资登记完成通知后，投资者可继续办理商业登记及相关主管部门要求的许可。第8条对列入排除活动清单的投资活动规定了相应的审批程序。申请材料因登记类别和拟开展的活动而异。准备申请时，可先明确投资主体、股权结构和经营活动，再整理适用于该类别的文件。政府收费与专业咨询服务费用分别计算。';
const changes={
 'ed-de79e01be6e596322edf8abd':{title:'Saudi investment registration for foreign investors',summary:'Understand investment registration under the updated law, activity-specific approvals, document preparation and the subsequent company registration steps.',body:enBody},
 'ed-2856f767f95e62017d02fcea':{title:'沙特外资投资登记申请指南',summary:'了解沙特现行投资法下的投资登记、适用的活动审批、申请材料及后续商业登记步骤。',body:zhBody},
 'ed-d86e3899fd96bda49fabb493':{title:'Guide to incorporation documents for foreign investors',summary:'Organize company records, financial documents and authorization materials around the investor category, activity and entity structure.',body:'Start with the proposed business activity, the investor category, and the intended legal entity. Saudi investment registration document requirements depend on the registration category and activity. A practical preparation file separates corporate records, ownership information, financial documents, and signatory records so that each item can be reviewed for relevance and consistency.',sections:[
  {h2:'Document categories to prepare',body:'Maintain a working checklist organized by corporate identity, investor identity, financial records, authority to sign, and activity-specific materials. Track which documents are available and which still require preparation.',subsections:[{h3:'Foreign corporate applicants',body:'The Ministry of Investment FAQ lists an authenticated foreign commercial registration and financial statements for the last financial year for the foreign company applying for registration, together with activity-specific requirements. Premium Residency holders are exempt from the commercial registration and financial statements in the stated requirements.'},{h3:'Investor and signatory information',body:'For practical preparation, organize identity information and authority to sign alongside the corporate records. Use consistent names and ownership details throughout the working file.'}]},
  {h2:'Validity, translation, and attestation',body:'Create a dated inventory of document versions, issuing countries and any authentication requirements relevant to the chosen registration route. Keep originals separate from working copies.',subsections:[{h3:'Name and entity consistency',body:'Compare company names, signatory names and ownership details across the documents before assembling the application file.'}]},
  {h2:'Organizing the submission file',body:'Assign an owner to each document and record its current preparation status. Keep activity-specific materials together and identify any missing records before moving to the next procedural stage.',subsections:[{h3:'Final document inventory',body:'Use a dated checklist to identify the current versions of the documents, outstanding items, and the person responsible for completing each item.'}]}
 ]}
};
const decisions={
 'ed-2e5dc4044e38739d8060e1d8':['ed-de79e01be6e596322edf8abd','overlapping_registration_guidance'],
 'ed-84da7b666645c94c2f2dcca5':['ed-de79e01be6e596322edf8abd','inconsistent_and_unsupported_license_categories'],
 'ed-c8f31864983c2a77b5844f6a':['ed-de79e01be6e596322edf8abd','overlapping_generic_registration_guidance'],
 'ed-616fc4995679ab7cd464a24b':['ed-d86e3899fd96bda49fabb493','planning_instructions_replaced_by_visitor_checklist'],
 'ed-df5b9678b2973fd124a023cf':['ed-7322f9b12cec545e026d84de','outdated_license_claim_existing_corrected_route'],
 'ed-0621d11614935219d9501e01':['ed-2856f767f95e62017d02fcea','overlapping_registration_guidance'],
 'ed-323e5490f9b1876bad6d15a8':['ed-2856f767f95e62017d02fcea','outdated_license_and_universal_document_claims'],
 'ed-85f782ed76422444b8b963ba':['ed-2856f767f95e62017d02fcea','overlapping_generic_registration_guidance']
};
function inventory(items){
 if(!Array.isArray(items))return null;
 const matched=items.filter(x=>Object.prototype.hasOwnProperty.call(expected,x?.id));
 if(matched.length!==Object.keys(expected).length||new Set(matched.map(x=>x.id)).size!==matched.length||matched.some(x=>hash(x)!==expected[x.id]))return null;
 const by=new Map(matched.map(x=>[x.id,x]));
 for(const [id,[target]] of Object.entries(decisions)){
  const a=by.get(id),b=by.get(target);
  if(a.status!=='pending'||b.status!=='approved'||a.lang!==b.lang||a.slug!==b.slug||a.kind!=='guide'||b.kind!=='guide'||b.auto_published!==true)return null;
  if(items.filter(i=>i.status==='approved'&&i.lang===a.lang&&i.slug===a.slug).length!==1)return null;
 }
 return by;
}
function plan(items,pages,now){
 const by=inventory(items);
 if(!by||!sourceProof(pages)||!Number.isFinite(Date.parse(now)))return null;
 const updated=new Map(),receipt=[];
 for(const [id,copy] of Object.entries(changes)){
  const before=by.get(id);
  const after={...before,...copy,updatedAt:now,review_preflight:undefined,claim_evidence:undefined,verified_sources:[],cited_sources:[LAW,FAQ],source_verification:'not_independently_checked'};
  // Existing route, pricing/scope metadata, provenance and approval stay intact.
  updated.set(id,after);receipt.push({id,before,after,action:'canonical_revised'});
 }
 for(const [id,[target,reason]] of Object.entries(decisions)){
  const before=by.get(id),after={...before,status:'rejected',updatedAt:now};
  updated.set(id,after);receipt.push({id,before,after,target,reason,action:'superseded_not_published'});
 }
 return {version:VERSION,items:items.map(i=>updated.get(i.id)||i),receipt,revised:3,retired:8,sources:[LAW,FAQ],independently_verified:false};
}
module.exports={VERSION,LAW,FAQ,expected,proofRequirements,hash,sourceProof,sourceDiagnostics,inventory,plan};
