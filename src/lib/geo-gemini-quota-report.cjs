'use strict';
const {knownGeminiModel,pacificDay}=require('./geo-gemini-quota-policy.cjs');
const validInt=x=>Number.isSafeInteger(x)&&x>=0;
function report({enabled=false,groups,attempts,observations,now=Date.now()}={}){
 const lines=['Gemini: '+(enabled?'الحجز الذري مفعّل':'الحجز الذري غير مفعّل')];
 const day=pacificDay(now);
 if(Array.isArray(observations)&&observations.length<1000){
  const counts=new Map();
  for(const row of observations){
   if(pacificDay(Date.parse(row.created_at))!==day)continue;
   const m=row.metadata||{},id=knownGeminiModel(m.requested_model)||'غير محدد';
   counts.set(id,(counts.get(id)||0)+1);
  }
  lines.push('طلبات توليد مرصودة: '+([...counts].map(([id,n])=>id+' '+n).join('، ')||'0')+' (سجل النظام فقط)');
 }else lines.push('طلبات التوليد المرصودة: غير مؤكدة');
 if(!enabled||!Array.isArray(groups)||groups.length>=100||!Array.isArray(attempts)||attempts.length>=1000){lines.push('رصيد الحصة: غير مؤكد');return lines.join('\n')}
 let verified=0;
 for(const g of groups){
  const models=Array.isArray(g.models)?g.models.map(knownGeminiModel):[];
  const evidence=g.enabled===true&&g.free_verified===true&&g.exclusive_usage_verified===true&&g.baseline_day===day&&Date.parse(g.verified_at)<=now&&now<Date.parse(g.expires_at)&&Date.parse(g.baseline_at)<=now&&validInt(g.rpd)&&g.rpd>0&&validInt(g.baseline_requests);
  if(!models.length||models.some(x=>!x)||!evidence)continue;
  const reserved=attempts.filter(a=>a.quota_group===g.quota_group&&pacificDay(Date.parse(a.reserved_at))===day).length;
  const used=g.baseline_requests+reserved,cap=Math.floor(g.rpd*.8);
  const remaining=Math.max(0,cap-used);
  lines.push(models.join(' + ')+': متاح ضمن السقف المحافظ '+remaining+' | محجوز محلياً '+reserved+' | احتياطي '+(g.rpd-cap)+(Date.parse(g.cooldown_until)>now?' | تهدئة':''));
  verified++;
 }
 if(!verified){const expired=groups.some(g=>g.enabled===true&&Date.parse(g.expires_at)<=now);lines.push(expired?'الحصة: انتهى دليل التحقق — محجوب':'رصيد الحصة: غير مؤكد');}
 return lines.join('\n');
}
module.exports={report};
