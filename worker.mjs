import {draft} from './draft.mjs'
import {settings,translate} from './qwen.mjs'

async function matches(a,b){
 const hash=s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
 const [x,y]=await Promise.all([hash(a),hash(b)])
 return new Uint8Array(x).reduce((diff,v,i)=>diff|(v^new Uint8Array(y)[i]),0)===0
}

export default {async fetch(req,env){
 const url=new URL(req.url)
 const headers={'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'}
 const send=(status,data)=>Response.json(data,{status,headers})
 const config=settings(env)
 if(!config||!env.TRIAL_LIMIT||!/^[!-~]{16,128}$/.test(env.TRIAL_PASSWORD||''))
   return new Response('請檢查三項密鑰設定。Check all three Worker secrets.',{status:503,headers})
 if(!await matches(req.headers.get('Authorization')||'','Basic '+btoa('teacher:'+env.TRIAL_PASSWORD)))
   return new Response('Sign in as teacher',{status:401,headers:{...headers,'WWW-Authenticate':'Basic realm="YCK2 trial - teacher"'}})
 if(req.method==='GET'||req.method==='HEAD'){
   const res=await env.ASSETS.fetch(req)
   const out=new Response(res.body,res)
   for(const [name,value] of Object.entries(headers))out.headers.set(name,value)
   return out
 }
 if(!['/api/translate','/api/draft'].includes(url.pathname)||req.method!=='POST')return send(404,{})
 if(req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')!=='application/json')return send(403,{})
 try{
 let body=''
 if(!req.body)return send(400,{})
 for await(const chunk of req.body.pipeThrough(new TextDecoderStream())){
   body+=chunk
   if(body.length>12000)return send(413,{})
 }
 let input
 try{input=JSON.parse(body)}catch{return send(400,{})}
 if(url.pathname==='/api/draft')return await draft(input,env,send)
 return await translate(input,config,async()=> (await env.TRIAL_LIMIT.limit({key:'teacher'})).success,send)
 }catch{return send(502,{})}
}}
