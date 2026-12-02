'use strict';
// Pinned CLI, actual tool round trip against a synthetic loopback model.
// Do not enable the agent when installation or the smoke test fails.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const agent=require('./geo-opencode-agent.cjs');
async function main(){
 const base=path.dirname(agent.marker);
 fs.mkdirSync(base,{recursive:true});fs.rmSync(agent.marker,{force:true});
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'geo-oc-install-'));
 try{
  const env={HOME:home,CI:'true',npm_config_audit:'false',npm_config_fund:'false',npm_config_registry:'https://registry.npmjs.org/'};
  for(const k of ['PATH','LANG','LC_ALL','TMPDIR','SSL_CERT_FILE','NODE_EXTRA_CA_CERTS'])if(process.env[k])env[k]=process.env[k];
  const installed=spawnSync('npm',['install','--prefix',base,'--no-save','--no-package-lock','--no-audit','--no-fund','opencode-ai@'+agent.version],{env,timeout:100000,stdio:'ignore'});
  if(installed.status!==0||!fs.existsSync(agent.installed))throw Error('install_unavailable');
  const version=spawnSync(agent.installed,['--version'],{env,timeout:10000,encoding:'utf8'});
  if(version.status!==0||!String(version.stdout).includes(agent.version))throw Error('version_unconfirmed');
  // OpenCode v1.19.5 checks both private config roots for this dependency.
  // Build a real pinned npm dependency tree and lockfile, not a fake marker.
  fs.mkdirSync(agent.configDeps,{recursive:true});
  fs.writeFileSync(path.join(agent.configDeps,'package.json'),JSON.stringify({name:'geo-opencode-config-deps',version:'1.0.0',private:true,dependencies:{'@opencode-ai/plugin':agent.version}}));
  const deps=spawnSync('npm',['install','--prefix',agent.configDeps,'--save-exact','--package-lock','--no-audit','--no-fund','--ignore-scripts'],{env,timeout:100000,stdio:'ignore'});
  if(deps.status!==0)throw Error('config_dependencies_unavailable');
  let called=0,sawSkillResult=false;
  const result=await agent.runAgent('Invoke the evidence-verification skill, then return the supplied JSON schema with one goal. This is a synthetic test.','groq:openai/gpt-oss-20b',{
   smoke:true,timeoutMs:45000,startupMs:40000,maxRequests:2,turn:async({body,onRequest})=>{
    onRequest();called++;
    let message;
    if(called===1){
     if(!body.tools?.some(t=>t.function?.name==='skill'))return {error:'skill_tool_missing'};
     message={role:'assistant',content:null,tool_calls:[{id:'geo_skill_fixture',type:'function',function:{name:'skill',arguments:JSON.stringify({name:'evidence-verification'})}}]};
    }else{
     sawSkillResult=body.messages.some(m=>m.role==='tool'&&m.tool_call_id==='geo_skill_fixture'&&String(m.content).length>100);
     if(!sawSkillResult)return {error:'skill_result_missing'};
     message={role:'assistant',content:JSON.stringify({opportunities:[],goals:[{slot:0,proof:'synthetic-only'}],drafts:[],editorial_actions:[]})};
    }
    return {data:{id:'geo-smoke-'+called,object:'chat.completion',created:1,model:'worker',choices:[{index:0,message,finish_reason:called===1?'tool_calls':'stop'}],usage:{prompt_tokens:10,completion_tokens:10,total_tokens:20}}};
   }
  });
  if(called!==2||!sawSkillResult||!result.diagnostics?.configDepsSeeded||result.engine!=='opencode_agent'||result.data?.goals?.[0]?.proof!=='synthetic-only'){
   console.log('[GEO_OPENCODE_SMOKE] '+JSON.stringify({called,sawSkillResult,error:result.error||null,diagnostics:result.diagnostics||null}));
   throw Error('agent_skill_smoke_unconfirmed');
  }
  fs.writeFileSync(agent.marker,JSON.stringify({version:agent.version,smoke:'actual_cli_skill_roundtrip',firstGatewayMs:result.diagnostics?.firstGatewayMs,checkedAt:new Date().toISOString()}),{mode:0o600});
  console.log('[GEO_OPENCODE_RUNTIME] '+JSON.stringify({status:'verified',version:agent.version,skill_roundtrip:true,config_dependencies_seeded:true,first_gateway_ms:result.diagnostics?.firstGatewayMs,live_provider_requests:0}));
 }catch(e){
  console.log('[GEO_OPENCODE_RUNTIME] '+JSON.stringify({status:'direct_fallback',reason:['install_unavailable','version_unconfirmed','config_dependencies_unavailable','agent_skill_smoke_unconfirmed'].includes(e.message)?e.message:'runtime_unavailable',version:agent.version}));
 }finally{fs.rmSync(home,{recursive:true,force:true})}
}
main().catch(()=>{console.log('[GEO_OPENCODE_RUNTIME] {"status":"direct_fallback","reason":"setup_unavailable"}')});
