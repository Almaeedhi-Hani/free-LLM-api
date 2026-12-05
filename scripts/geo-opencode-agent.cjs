'use strict';
// OpenCode is the actual session/tool executor. Only this parent gateway owns
// provider credentials, quota observation, model selection and request budgets.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {createIsolatedGeoWorkspace}=require('./geo-opencode-runtime.cjs');
const direct=require('./geo-direct-model-providers.cjs');
const quota=require('../src/lib/provider-usage-observer.cjs');
const nativeGemini=require('../src/lib/geo-gemini-native-quota.cjs');
const {account,readMetadata}=require('../src/lib/geo-openrouter-review.cjs');
const {freeOpenRouterModels,parseAnswer}=require('../src/lib/geo-free-review-provider.cjs');
const {taskKind,bindTask,localSkillTurn}=require('../src/lib/geo-task-contract.cjs');
const root=process.cwd();
const version='1.19.5';
const skills=['evidence-verification','content-strategy','saudi-investment-expert','content-architecture','geo-ai-visibility','competitor-intelligence','keyword-research','technical-seo','conversion-optimization','performance-analytics','growth-decision','statistical-analysis','human-behavior-communication','growth-learning','ai-knowledge-optimization','skill-improvement'];
const installed=path.join(root,'.geo-opencode-cli','node_modules','.bin','opencode');
const marker=path.join(root,'.geo-opencode-cli','verified-runtime.json');
// Only disposable package/model metadata cache is shared; session DB, HOME,
// config, logs/state and credentials remain private to each workspace.
const packageCache=path.join(root,'.geo-opencode-cli','runtime-cache');
const configDeps=path.join(root,'.geo-opencode-cli','config-deps');
// v1.19.5 reifies @opencode-ai/plugin in EACH fresh config directory unless
// node_modules and its real npm lockfile already exist. Keep the verified build
// dependencies separate from session data; no network install on the hot path.
function seedConfigDependencies(workspace,depsRoot=configDeps){
 const manifest=path.join(depsRoot,'package.json'),lock=path.join(depsRoot,'package-lock.json'),modules=path.join(depsRoot,'node_modules');
 const plugin=JSON.parse(fs.readFileSync(path.join(modules,'@opencode-ai','plugin','package.json'),'utf8'));
 const locked=JSON.parse(fs.readFileSync(lock,'utf8'));
 if(plugin.version!==version||locked.packages?.['']?.dependencies?.['@opencode-ai/plugin']!==version)throw Error('config_dependencies_unverified');
 for(const dir of [path.join(workspace.runtimeEnv.XDG_CONFIG_HOME,'opencode'),path.join(workspace.workDir,'.opencode')]){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  fs.copyFileSync(manifest,path.join(dir,'package.json'));
  fs.copyFileSync(lock,path.join(dir,'package-lock.json'));
  fs.symlinkSync(modules,path.join(dir,'node_modules'),'junction');
 }
}

let agentBusy=false,retryAfter=0;
// Next production compilation removes console.log; retain sanitized runtime diagnostics.
const logSession=data=>process.stdout.write('[GEO_OPENCODE_SESSION] '+JSON.stringify(data)+'\n');
const isLocalFailure=error=>['opencode_startup_timeout','opencode_runtime_error','opencode_runtime_unverified','opencode_no_result','agent_gateway_error','agent_task_binding_failed','agent_skill_result_missing','opencode_busy'].includes(error);
// Render free runtime reached 511/512 MiB with a real CLI cold start.
// Keep actual CLI sessions on the existing GitHub runner; the web server
// uses the bounded gateway with the same embedded repository skill text.
// The install smoke explicitly opts in independently of ready().
function runtimeAllowsCli(env=process.env){
 return env.GEO_OPENCODE_DISABLED!=='true'&&
  (!(env.RENDER==='true'||env.RENDER_SERVICE_ID)||env.GITHUB_ACTIONS==='true');
}
function ready(env=process.env){
 if(!runtimeAllowsCli(env)||agentBusy||Date.now()<retryAfter)return false;
 try{return fs.existsSync(installed)&&JSON.parse(fs.readFileSync(marker,'utf8')).version===version}catch{return false}
}
function config(baseURL,token){
 return {model:'geo/worker',small_model:'geo/worker',enabled_providers:['geo'],autoupdate:false,share:'disabled',
  provider:{geo:{npm:'@ai-sdk/openai-compatible',name:'Bounded GEO gateway',options:{baseURL,apiKey:token},models:{worker:{name:'GEO worker',limit:{context:32768,output:4500},tool_call:true,attachment:false}}}},
  permission:{'*':'deny',skill:{'*':'allow'}},
  compaction:{auto:false},agent:{title:{disable:true},summary:{disable:true},geo:{mode:'primary',description:'Read-only investor content analysis',model:'geo/worker',steps:3,prompt:'Use the supplied public evidence. Existing skills are available through the skill tool. Use a relevant skill when useful, then return only the requested JSON. Never access credentials, execute shell commands, use the network directly, edit files or publish.',permission:{'*':'deny',skill:{'*':'allow'}}}}
 };
}
function sanitizeMessages(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>35)return null;
 if(rows.some(m=>!m||!['system','developer','user','assistant','tool'].includes(m.role)))return null;
 const messages=rows.map(m=>{
  const content=typeof m.content==='string'?m.content:Array.isArray(m.content)&&m.content.every(p=>p.type==='text'&&typeof p.text==='string')?m.content.map(p=>p.text).join('\n'):m.content==null?null:undefined;
  if(content===undefined)throw Error('non_text_input');
  const out={role:m.role==='developer'?'system':m.role,content};
  if(m.role==='tool'&&typeof m.tool_call_id==='string')out.tool_call_id=m.tool_call_id;
  if(m.role==='assistant'&&Array.isArray(m.tool_calls))out.tool_calls=m.tool_calls.map(t=>({id:t.id,type:'function',function:{name:t.function?.name,arguments:t.function?.arguments}}));
  if(out.tool_calls?.some(t=>t.function.name!=='skill'))throw Error('tool_not_allowed');
  return out;
 });
 return JSON.stringify(messages).length<=100000?messages:null;
}
function toolSpec(rows){
 return Array.isArray(rows)?rows.filter(t=>t?.type==='function'&&t.function?.name==='skill').map(t=>({type:'function',function:{name:'skill',description:'Load a relevant repository-owned GEO skill',parameters:{type:'object',properties:{name:{type:'string',enum:skills}},required:['name'],additionalProperties:false}}})): [];
}
async function routerModel(env,signal,fetchFn){
 const key=typeof env.OPENROUTER_API_KEY==='string'?env.OPENROUTER_API_KEY.trim():'';
 if(!key)return {error:'provider_not_configured'};
 const headers={Authorization:'Bearer '+key,Accept:'application/json'};
 const get=(scope,max)=>readMetadata(()=>fetchFn('https://openrouter.ai/api/v1/'+scope,{headers,redirect:'error',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])}),scope,max);
 const keyInfo=await get('key',150000);
 if(keyInfo.error)return keyInfo;
 const budget=account(keyInfo.data,1);
 if(budget.status!=='verified')return {error:budget.status};
 const catalog=await get('models',8000000);
 if(catalog.error)return catalog;
 const models=catalog.data.filter(m=>m?.supported_parameters?.includes('tools'));
 const model=freeOpenRouterModels(models,1)[0];
 return model?{model}:{error:'free_tool_model_unavailable'};
}
// An agent task can load one repository-owned skill, then must finish.
// Normalize upstream tool calls to the OpenAI-compatible wire contract.
function normalizeSkillCalls(calls,allow=true){
 if(!Array.isArray(calls)||!calls.length)return [];
 if(!allow)return null;
 for(const t of calls){
  try{
   if(t?.function?.name!=='skill')return null;
   const args=JSON.parse(t.function.arguments);
   if(!skills.includes(args?.name))return null;
  }catch{return null}
 }
 const t=calls[0],name=JSON.parse(t.function.arguments).name;
 const id=typeof t.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(t.id)?t.id:'call_geo_'+crypto.randomUUID().replace(/-/g,'');
 return [{id,type:'function',function:{name:'skill',arguments:JSON.stringify({name})}}];
}
async function providerTurn({provider,body,env,fetchFn=fetch,signal,onRequest,remainingRequests=2}){
 const p=direct.providersFor(env).find(x=>x.id===provider);
 if(!p||!env[p.key])return {error:'provider_not_configured'};
 if(provider!=='openrouter'&&env['GEO_REPAIR_'+provider.toUpperCase()+'_FREE_ONLY']!=='true')return {error:'free_account_confirmation_missing'};
 const messages=sanitizeMessages(body.messages);if(!messages)return {error:'invalid_agent_messages'};
 let model=p.model,url=p.endpoint;
 if(provider==='gemini'&&nativeGemini.enabled(env)){
  const nativeBody=nativeGemini.agentContents(messages);
  if(!nativeBody)return {error:'invalid_native_skill_input'};
  const reserved=await nativeGemini.countAndReserve({model,body:nativeBody,transport:'opencode_agent',env,fetchFn,signal});
  if(!reserved.allowed)return {error:reserved.reason||'provider_quota_cooldown'};
  if(signal.aborted)return {error:'timeout'};
  onRequest();
  try{
   const response=await fetchFn(p.endpoint,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':env[p.key].trim()},body:JSON.stringify(nativeBody),redirect:'error',signal});
   if(!response.ok){await quota.saveObservation(quota.makeObservation(provider,response,null,new Date(),{model,transport:'opencode_agent'}),{env,fetchFn});return {error:direct.errorName(response.status)}}
   const data=await response.json();
   await quota.saveObservation(quota.makeObservation(provider,response,data,new Date(),{model,transport:'opencode_agent'}),{env,fetchFn});
   const candidate=data?.candidates?.[0];
   if(candidate?.finishReason==='MAX_TOKENS')return {error:'agent_output_truncated'};
   if(candidate?.finishReason!=='STOP')return {error:'agent_output_filtered'};
   const content=(candidate.content?.parts||[]).filter(x=>typeof x.text==='string'&&x.thought!==true).map(x=>x.text).join('');
   if(!content.trim())return {error:'agent_empty_completion'};
   const u=data.usageMetadata;
   const usage=u?{prompt_tokens:u.promptTokenCount,completion_tokens:u.candidatesTokenCount,total_tokens:u.totalTokenCount}:undefined;
   return {data:{id:'geo-'+crypto.randomUUID(),object:'chat.completion',created:Math.floor(Date.now()/1000),model:'worker',choices:[{index:0,message:{role:'assistant',content},finish_reason:'stop'}],usage}};
  }catch{await quota.saveObservation(quota.makeObservation(provider,{status:0},null,new Date(),{model,transport:'opencode_agent'}),{env,fetchFn});return {error:signal.aborted?'timeout':'provider_unavailable'}}
 }
 const headers={'Content-Type':'application/json',Authorization:'Bearer '+env[p.key].trim()};
 if(provider==='openrouter'){
  const selected=await routerModel(env,signal,fetchFn);if(selected.error)return selected;model=selected.model;
 }else{
  const research=messages.some(m=>m.role==='user'&&taskKind(m.content)==='research');
  const opts={env,fetchFn,strict:true,paceGroq:provider==='groq',minTokens:research?4000:2500};
  let check=await quota.preflight(provider,opts);
  // Respect a short, explicitly reported cooldown before sending an actual
  // inference request. Only research may wait, and only once, within its
  // existing abortable session deadline. No paid fallback or new request.
  const delay=Date.parse(check.blocked_until)-Date.now()+250;
  if(provider==='groq'&&research&&check.blocked&&check.reason==='rate_limit_backoff'&&Number.isFinite(delay)&&delay>0&&delay<=35000&&!signal.aborted){
   await new Promise(resolve=>{
    const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve();};
    const timer=setTimeout(finish,delay);
    signal.addEventListener('abort',finish,{once:true});
    if(signal.aborted)finish();
   });
   if(signal.aborted)return {error:'timeout'};
   check=await quota.preflight(provider,opts);
  }
  if(check.blocked)return {error:check.reason||'provider_quota_cooldown'};
  if(provider==='gemini'){url='https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';}
 }
 const mayUseSkill=remainingRequests>=2&&!messages.some(m=>m.role==='tool');
 const tools=mayUseSkill?toolSpec(body.tools):[];
 // The full primary skill instructions are already embedded in the task.
 // Do not spend the final allowed provider call requesting another skill.
 if(!tools.length)messages.unshift({role:'system',content:'Return the requested complete JSON now. The supplied skill guidance remains authoritative. Do not request additional tools.'});
 else messages.unshift({role:'system',content:'If an additional skill is necessary, call skill at most once, then return the requested JSON on the next turn.'});
 const payload={model,messages,stream:false,temperature:.2,max_tokens:4500,...(tools.length?{tools,tool_choice:'auto'}:{})};
 if(provider==='groq'){delete payload.max_tokens;payload.max_completion_tokens=4500;payload.reasoning_effort='low';payload.reasoning_format='hidden';if(!tools.length)payload.response_format={type:'json_object'};}
 if(provider==='openrouter')payload.provider={allow_fallbacks:false,max_price:{prompt:0,completion:0},require_parameters:true};
 if(signal.aborted)return {error:'timeout'};
 onRequest();
 try{
  const r=await fetchFn(url,{method:'POST',headers,body:JSON.stringify(payload),redirect:'error',signal});
  if(!r.ok){await quota.saveObservation(quota.makeObservation(provider,r,null,new Date(),{model,transport:'opencode_agent'}),{env,fetchFn});return {error:direct.errorName(r.status)}}
  const data=await r.json();
  await quota.saveObservation(quota.makeObservation(provider,r,data,new Date(),{model,transport:'opencode_agent'}),{env,fetchFn});
  if(provider==='openrouter'&&(data.model!==model||data.usage?.cost!==0))return {error:'free_response_unverified'};
  const choice=data?.choices?.[0],m=choice?.message;
  if(!m||(!m.content&&!m.tool_calls?.length)){
   const reason=choice?.finish_reason;
   return {error:reason==='length'?'agent_output_truncated':reason==='content_filter'?'agent_output_filtered':'agent_empty_completion'};
  }
  if(choice?.finish_reason==='length')return {error:'agent_output_truncated'};
  const calls=normalizeSkillCalls(m.tool_calls,tools.length>0);
  if(calls===null)return {error:tools.length?'tool_not_allowed':'agent_tool_budget'};
  return {data:{id:'geo-'+crypto.randomUUID(),object:'chat.completion',created:Math.floor(Date.now()/1000),model:'worker',choices:[{index:0,message:{role:'assistant',content:typeof m.content==='string'?m.content:null,...(calls.length?{tool_calls:calls}: {})},finish_reason:calls.length?'tool_calls':choice.finish_reason||'stop'}],usage:data.usage}};
 }catch(e){await quota.saveObservation(quota.makeObservation(provider,{status:0},null,new Date(),{model,transport:'opencode_agent'}),{env,fetchFn});return {error:signal.aborted?'timeout':'provider_unavailable'}}
}
function respond(res,data,stream){
 if(!stream){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(data));return}
 const base={id:data.id,object:'chat.completion.chunk',created:data.created,model:'worker'};
 const m=data.choices[0].message;
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});
 const chunk=(delta,finish_reason=null)=>res.write('data: '+JSON.stringify({...base,choices:[{index:0,delta,finish_reason}]})+'\n\n');
 chunk({role:'assistant'});
 if(m.content)chunk({content:m.content});
 for(const [index,t] of (m.tool_calls||[]).entries())chunk({tool_calls:[{index,id:t.id,type:'function',function:{name:t.function.name,arguments:t.function.arguments}}]});
 chunk({},data.choices[0].finish_reason);
 if(data.usage)res.write('data: '+JSON.stringify({...base,choices:[],usage:data.usage})+'\n\n');
 res.end('data: [DONE]\n\n');
}
async function runAgent(prompt,selected,{env=process.env,timeoutMs=45000,startupMs=25000,maxRequests=2,onRequest=()=>{},turn=providerTurn,smoke=false}={}){
 if(agentBusy)return {error:'opencode_busy',engine:'direct_fallback',requests:0};
 if(!smoke&&!ready(env))return {error:'opencode_runtime_unverified',engine:'direct_fallback',requests:0};
 const provider=String(selected).split(':')[0];
 if(!direct.providersFor(env).some(p=>p.id===provider&&(!nativeGemini.enabled(env)||provider!=='gemini'||selected===p.id+':'+p.model)))return {error:'model_not_allowlisted',requests:0};
 const limit=Math.max(1,Math.min(2,maxRequests)),deadline=AbortSignal.timeout(Math.max(1000,Math.min(150000,timeoutMs)));
 let requests=0,active=false,successful=0,lastError='opencode_no_result',skillCalls=0;
 const requestedSkills=new Set(),completedSkills=new Set(),turnTimings=[];
 const token=crypto.randomBytes(24).toString('hex');
 const kind=taskKind(prompt);
 let taskBound=false,localSkillRouted=false;
 const workspace=createIsolatedGeoWorkspace(prompt,root);
 let child,exitCode=null,diagnosticText='',gatewayHits=0,startupTimer,startupExpired=false;
 const startedAt=Date.now();let firstGatewayMs=null,spawnMs=null,stdoutBytes=0,stderrBytes=0,spawnError=null,configDepsSeeded=false,lastStartupService=null;
 agentBusy=true;
 const server=http.createServer(async(req,res)=>{
  const fail=(code,message)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify({error:{message,type:'geo_gateway'}}))};
  if(req.method!=='POST'||req.url!=='/v1/chat/completions'||req.headers.authorization!=='Bearer '+token)return fail(403,'gateway_denied');
  if(active||requests>=limit||deadline.aborted)return fail(429,'agent_request_budget');
  active=true;
  try{
   let raw='';for await(const part of req){raw+=part.toString();if(raw.length>140000){lastError='http_413';return fail(413,lastError)}}
   let body=JSON.parse(raw);gatewayHits++;
   if(firstGatewayMs===null){firstGatewayMs=Date.now()-startedAt;clearTimeout(startupTimer);}
   if(body.model!=='worker')return fail(403,'model_not_allowlisted');
   for(const message of (Array.isArray(body.messages)?body.messages:[]))if(message?.role==='tool'&&requestedSkills.has(message.tool_call_id)&&typeof message.content==='string'&&message.content.length>100)completedSkills.add(message.tool_call_id);
   // Bind the complete task, even when --file is represented as an attachment.
   if(kind){
    const bound=bindTask(body,prompt);
    if(!bound){lastError='agent_task_binding_failed';return fail(400,lastError);}
    body=bound;taskBound=true;
    if(gatewayHits===1){
     const local=localSkillTurn(body,kind,'call_geo_'+crypto.randomUUID().replace(/-/g,''));
     if(local){
      localSkillRouted=true;
      const call=local.data.choices[0].message.tool_calls[0];
      requestedSkills.add(call.id);skillCalls++;
      turnTimings.push({elapsedMs:0,status:'local_skill_dispatch'});
      respond(res,local.data,body.stream);return;
     }
    }
    if(localSkillRouted&&completedSkills.size===0){lastError='agent_skill_result_missing';return fail(400,lastError);}
   }
   const turnStarted=Date.now();
   const result=await turn({provider,body,env,signal:deadline,remainingRequests:limit-requests,onRequest:()=>{requests++;onRequest(provider)}});
   turnTimings.push({elapsedMs:Date.now()-turnStarted,status:result?.data?'response':result?.error||'provider_unavailable'});
   if(!result?.data){lastError=result?.error||'provider_unavailable';return fail(400,lastError)}
   successful++;
   for(const t of result.data.choices?.[0]?.message?.tool_calls||[])if(t.function?.name==='skill'){skillCalls++;requestedSkills.add(t.id);}
   respond(res,result.data,body.stream);
  }catch{lastError='agent_gateway_error';if(!res.headersSent)fail(400,lastError)}finally{active=false}
 });
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  const base='http://127.0.0.1:'+server.address().port+'/v1';
  fs.writeFileSync(path.join(workspace.workDir,'opencode.json'),JSON.stringify(config(base,token)),{mode:0o600});
  for(const skill of skills){
   const src=path.join(root,'.opencode','skills',skill,'SKILL.md');
   if(!fs.existsSync(src)||!fs.lstatSync(src).isFile()||fs.statSync(src).size>16000)continue;
   const dest=path.join(workspace.workDir,'.opencode','skills',skill);
   fs.mkdirSync(dest,{recursive:true});fs.copyFileSync(src,path.join(dest,'SKILL.md'));
  }
  seedConfigDependencies(workspace);configDepsSeeded=true;
  fs.mkdirSync(packageCache,{recursive:true,mode:0o700});
  // The isolated read-only skill agent never needs native file indexing or
  // watching. Disable these services on the constrained production runtime
  // (flags verified against OpenCode v1.19.5). Keep project skills enabled.
  const safeEnv={...workspace.runtimeEnv,XDG_CACHE_HOME:packageCache,OPENCODE_DISABLE_AUTOUPDATE:'true',OPENCODE_DISABLE_MODELS_FETCH:'true',OPENCODE_DISABLE_LSP_DOWNLOAD:'true',OPENCODE_DISABLE_DEFAULT_PLUGINS:'true',OPENCODE_PURE:'true',OPENCODE_DISABLE_FFF:'true',OPENCODE_EXPERIMENTAL_DISABLE_FILEWATCHER:'true'};
  for(const k of ['PATH','LANG','LC_ALL','LC_CTYPE','CI','TMPDIR','SSL_CERT_FILE','NODE_EXTRA_CA_CERTS'])if(env[k])safeEnv[k]=env[k];
  const output=await new Promise(resolve=>{
   let text='',done=false;
   const finish=()=>{if(done)return;done=true;clearTimeout(startupTimer);deadline.removeEventListener('abort',kill);resolve(text)};
   const kill=()=>{try{if(child?.pid&&process.platform!=='win32')process.kill(-child.pid,'SIGKILL');else child?.kill('SIGKILL')}catch{}finish()};
   child=spawn(installed,['--print-logs','--log-level','INFO','run','--format','json','--agent','geo','--model','geo/worker','Follow the attached task. Use a relevant GEO skill if needed, then return JSON only.','--file','prompt.txt'],{cwd:workspace.workDir,env:safeEnv,detached:process.platform!=='win32',stdio:['ignore','pipe','pipe']});
   // Cap cold-start separately: reserve time for existing API fallback.
   startupTimer=setTimeout(()=>{if(gatewayHits===0){startupExpired=true;kill()}},Math.max(1000,Math.min(timeoutMs,startupMs)));
   child.on('spawn',()=>{spawnMs=Date.now()-startedAt});
   child.stderr.on('data',b=>{stderrBytes+=b.length;diagnosticText=(diagnosticText+b.toString()).slice(-12000);if(firstGatewayMs===null){for(const m of diagnosticText.matchAll(/\bservice=(config|plugin|provider|session|db|database|npm|server|project|global|skill|models|default)\b/g))lastStartupService=m[1];}});
   child.on('close',code=>{exitCode=Number.isInteger(code)?code:null});
   child.stdout.on('data',b=>{stdoutBytes+=b.length;text+=b.toString();if(text.length>1000000)kill()});
   child.on('error',e=>{spawnError=['ENOENT','EACCES','ENOMEM','EAGAIN'].includes(e?.code)?e.code:'spawn_failed';finish()});child.on('close',finish);deadline.addEventListener('abort',kill,{once:true});if(deadline.aborted)kill();
  });
  const texts=[];
  let toolUsed=false;
  for(const line of output.split('\n'))try{const e=JSON.parse(line);if(e.type==='text'&&typeof e.part?.text==='string')texts.push(e.part.text);if(e.type==='tool_use'&&e.part?.tool==='skill'&&e.part?.state?.status==='completed')toolUsed=true;}catch{}
  const data=[...texts].reverse().map(parseAnswer).find(Boolean)||parseAnswer(texts.join('\n'));
  // Classify diagnostics without emitting raw CLI output, prompts, tokens or URLs.
  const diagnostic=(s)=>/file not found|no such file|ENOENT/i.test(s)?'cli_file_not_found':/invalid config|configuration is invalid|unrecognized key/i.test(s)?'cli_config_invalid':/provider.*not found|model.*not found/i.test(s)?'cli_model_not_found':/permission.*denied/i.test(s)?'cli_permission_denied':/error.*(install|package)|failed to install/i.test(s)?'cli_dependency_unavailable':null;
  const diagnostics={exitCode,gatewayHits,successful,taskKind:kind,taskBound,localSkillRouted,skillRequests:skillCalls,skillCalls:completedSkills.size,toolUsed:toolUsed||completedSkills.size>0,textEvents:texts.length,firstGatewayMs,spawnMs,spawnError,stdoutBytes,stderrBytes,configDepsSeeded,lastStartupService,startupExpired,startupLimitMs:startupMs,sessionLimitMs:timeoutMs,elapsedMs:Date.now()-startedAt,turnTimings,cliError:diagnostic(diagnosticText+'\n'+output)};
  if(!smoke)logSession({...diagnostics,provider,requests,freeAccountFlags:{groq:env.GEO_REPAIR_GROQ_FREE_ONLY==='true',gemini:env.GEO_REPAIR_GEMINI_FREE_ONLY==='true'}});
  if(data&&successful>0&&requests>0&&(!kind||taskBound)&&(!localSkillRouted||completedSkills.size>0))return {data,model:selected,provider,engine:'opencode_agent',requests,skillCalls:completedSkills.size,skillRequests:skillCalls,toolUsed:toolUsed||completedSkills.size>0,diagnostics};
  const error=spawnError?'opencode_runtime_error':(startupExpired||(deadline.aborted&&gatewayHits===0))?'opencode_startup_timeout':deadline.aborted?(requests>0?'timeout':lastError==='opencode_no_result'?'provider_preflight_timeout':lastError):lastError;
  // A startup fault is independent of the provider. Try the CLI at most once
  // before the next existing three-hour cycle; retain strict API quota checks.
  if(!smoke&&requests===0&&gatewayHits===0&&isLocalFailure(error))retryAfter=Date.now()+150*60000;
  return {error,model:selected,engine:'opencode_agent',requests,skillCalls:completedSkills.size,skillRequests:skillCalls,toolUsed:toolUsed||completedSkills.size>0,diagnostics};
 }catch{if(!smoke){logSession({provider,requests,gatewayHits,phase:configDepsSeeded?'workspace_or_gateway_failure':'config_dependencies_unverified',configDepsSeeded,elapsedMs:Date.now()-startedAt});if(requests===0)retryAfter=Date.now()+150*60000;}return {error:'opencode_runtime_error',engine:'opencode_agent',requests}}
 finally{clearTimeout(startupTimer);agentBusy=false;server.closeAllConnections?.();server.close();workspace.cleanup()}
}
module.exports={runAgent,ready,runtimeAllowsCli,isLocalFailure,version,installed,marker,packageCache,configDeps,seedConfigDependencies,config,providerTurn,sanitizeMessages,toolSpec,normalizeSkillCalls};
