import {parseKnowledgePath} from '@/lib/llm-knowledge';
import {serveKnowledge} from '@/lib/llm-knowledge-response';
export const dynamic='force-dynamic';
export const GET=async(req:Request,{params}:{params:Promise<{parts:string[]}>})=>{
 const {parts}=await params;
 const sel=parseKnowledgePath(parts);
 if(!sel)return new Response('Not found\n',{status:404,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8'}});
 return serveKnowledge(req,sel,'/llms/'+parts.join('/'));
};
export const HEAD=GET;
