import {draft} from './draft.mjs'
import {settings,translate} from './qwen.mjs'

const DAILY_LIMIT=100
export class DraftQuota {
 constructor(state){this.state=state}
 async fetch(){
  return this.state.blockConcurrencyWhile(async()=>{
   const storage=this.state.storage
   const day=Math.floor((Date.now()+8*3600000)/86400000)
   const record=await storage.get('usage')
   const count=record?.day===day?record.count:0
   if(count>=DAILY_LIMIT)return new Response(null,{status:429})
   await storage.put('usage',{day,count:count+1})
   return Response.json({remaining:DAILY_LIMIT-count-1})
  })
 }
}

async function matches(a,b){
 const hash=s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
 const [x,y]=await Promise.all([hash(a),hash(b)])
 return new Uint8Array(x).reduce((diff,v,i)=>diff|(v^new Uint8Array(y)[i]),0)===0
}

export default {async fetch(req,env){
 const url=new URL(req.url)
 const headers={'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'}
 const send=(status,data)=>Response.json(data,{status,headers})
 const reading=req.method==='GET'||req.method==='HEAD'
 const publicFiles=['/','/index.html','/glossary.js','/docx.js','/word.js','/docx-license.txt','/favicon.ico']
 if(reading&&publicFiles.includes(url.pathname)){
   const res=await env.ASSETS.fetch(req)
   const out=new Response(res.body,res)
   for(const [name,value] of Object.entries(headers))out.headers.set(name,value)
   out.headers.set('X-Robots-Tag','noindex, nofollow')
   return out
 }
 if(!['/teacher','/api/draft','/api/translate'].includes(url.pathname))return send(404,{})
 const isDraft=url.pathname==='/api/draft'&&req.method==='POST'
 const config=isDraft?null:settings(env)
 if(!env.TRIAL_LIMIT)return send(503,{error:'rate-config'})
 if(!isDraft&&(!config||!/^[!-~]{16,128}$/.test(env.TRIAL_PASSWORD||'')))
   return new Response('請檢查三項密鑰設定。Check all three Worker secrets.',{status:503,headers})
 if(!isDraft&&!await matches(req.headers.get('Authorization')||'','Basic '+btoa('teacher:'+env.TRIAL_PASSWORD)))
   return new Response('Sign in as teacher',{status:401,headers:{...headers,'WWW-Authenticate':'Basic realm="YCK2 trial - teacher"'}})
 if(reading&&url.pathname==='/teacher'){
   const page=await env.ASSETS.fetch(new Request(url.origin+'/'))
   if(!page.ok)return send(503,{})
   const html=(await page.text()).replace('data-qwen="off"','data-qwen="ready"').replace('id=provider hidden onchange','id=provider onchange').replace('value=qwen hidden disabled','value=qwen')
   return new Response(req.method==='HEAD'?null:html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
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
 if(isDraft){
   const ip=req.headers.get('CF-Connecting-IP')
   if(!ip||!env.DRAFT_QUOTA)return send(503,{error:'quota-config'})
   let remaining
   return await draft(input,env,(status,data)=>send(status,{...data,remaining}),async()=>{
     const quota=env.DRAFT_QUOTA
     const id=quota.idFromName(ip)
     const response=await quota.get(id).fetch('https://quota.internal/')
     if(response.status===429)return false
     if(!response.ok)throw Error('quota')
     remaining=(await response.json()).remaining
     return true
   })
 }
 return await translate(input,config,async()=> (await env.TRIAL_LIMIT.limit({key:'teacher'})).success,send)
 }catch{return send(502,{})}
}}
