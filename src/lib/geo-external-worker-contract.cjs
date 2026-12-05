'use strict';
const {createHash}=require('node:crypto');
const PERIOD=10800000;
function validSlot(slot,now=Date.now()){
 if(typeof slot!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:00:00Z$/.test(slot))return false;
 const ms=Date.parse(slot);
 return Number.isFinite(ms)&&new Date(ms).toISOString().replace('.000Z','Z')===slot&&ms%PERIOD===0&&ms<=now&&now-ms<PERIOD;
}
function receiptId(slot,kind){
 if(!['claim','summary','research'].includes(kind))throw Error('invalid_receipt_kind');
 const h=createHash('sha256').update('geo-external-worker-v1|'+kind+'|'+slot).digest('hex');
 return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);
}
function readyCredentials(env){
 return ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','GEO_API_KEY','GEO_API_URL'].filter(k=>typeof env[k]!=='string'||!env[k].trim());
}
module.exports={validSlot,receiptId,readyCredentials};
