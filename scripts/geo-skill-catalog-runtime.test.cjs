'use strict';
// PR-only runtime qualification. No production invocation, credentials,
// external provider calls, task routing modifications, or skill activation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const agent=require('./geo-opencode-agent.cjs');
const {SKILLS,skillVersion}=require('../src/lib/geo-skill-learning.cjs');
const root=path.join(__dirname,'..','.opencode','skills');
const env={};for(const key of ['PATH','LANG','LC_ALL','LC_CTYPE','CI','TMPDIR','SSL_CERT_FILE','NODE_EXTRA_CA_CERTS'])if(process.env[key])env[key]=process.env[key];
const completion=(message,finish_reason)=>({data:{id:'catalog-fixture',object:'chat.completion',created:1,model:'worker',choices:[{index:0,message,finish_reason}],usage:{prompt_tokens:10,completion_tokens:10,total_tokens:20}}});
(async()=>{
 assert.equal(SKILLS.length,16);
 const verified=[];
 for(const name of SKILLS){
  const raw=fs.readFileSync(path.join(root,name,'SKILL.md'));
  const md=raw.toString('utf8'),body=md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/,'');
  const heading=body.split(/\r?\n/).find(line=>line.trim().length>15);
  assert(heading,name+' expected body');
  const id='call_catalog_'+name.replace(/-/g,'_');
  let calls=0,sawBody=false;
  const result=await agent.runAgent(JSON.stringify({fixture:'catalog-only',name}),'groq:openai/gpt-oss-20b',{
   env,smoke:true,maxRequests:2,timeoutMs:30000,startupMs:20000,
   turn:async({body,onRequest})=>{
    onRequest();calls++;
    if(calls===1){
     if(!body.tools?.some(t=>t.function?.name==='skill'))return {error:'skill_tool_missing'};
     return completion({role:'assistant',content:null,tool_calls:[{id,type:'function',function:{name:'skill',arguments:JSON.stringify({name})}}]},'tool_calls');
    }
    if(calls!==2)return {error:'fixture_turn_overflow'};
    const reply=body.messages.find(m=>m.role==='tool'&&m.tool_call_id===id);
    sawBody=typeof reply?.content==='string'&&reply.content.includes(heading.trim());
    if(!sawBody)return {error:'skill_body_not_delivered'};
    return completion({role:'assistant',content:JSON.stringify({opportunities:[],goals:[{proof:'catalog-fixture',name}],drafts:[],editorial_actions:[]})},'stop');
   }
  });
  assert(calls===2&&sawBody&&result.engine==='opencode_agent'&&result.requests===2&&result.skillCalls===1&&result.data?.goals?.[0]?.name===name,name+' runtime roundtrip failed: '+(result.error||'unexpected'));
  assert.deepEqual(result.skillRefs,[{name,sha256:skillVersion(raw)}],name+' runtime hash mismatch');
  verified.push(name);console.log('PASS actual OpenCode skill '+name+' '+skillVersion(raw)+' live_provider_requests=0');
 }
 assert.deepEqual(verified,SKILLS);
 console.log('PASS all 16 OpenCode skills loaded through actual CLI; 0 live provider requests; behavior quality not certified');
})().catch(e=>{console.error(e);process.exitCode=1});
