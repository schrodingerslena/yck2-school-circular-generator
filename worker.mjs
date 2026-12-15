import './glossary.js'

async function matches(a,b){
 const hash=s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
 const [x,y]=await Promise.all([hash(a),hash(b)])
 return new Uint8Array(x).reduce((diff,v,i)=>diff|(v^new Uint8Array(y)[i]),0)===0
}

export default {async fetch(req,env){
 const url=new URL(req.url)
 const headers={'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'}
 const send=(status,data)=>Response.json(data,{status,headers})
 const ws=env.QWEN_WORKSPACE?.trim(),key=env.DASHSCOPE_API_KEY?.trim()
 if(!key||!/^[-a-z0-9]{1,63}$/i.test(ws||'')||!/^[!-~]{16,128}$/.test(env.TRIAL_PASSWORD||''))
   return new Response('請檢查三項密鑰設定。Check all three Worker secrets.',{status:503,headers})
 if(!await matches(req.headers.get('Authorization')||'','Basic '+btoa('teacher:'+env.TRIAL_PASSWORD)))
   return new Response('Sign in as teacher',{status:401,headers:{...headers,'WWW-Authenticate':'Basic realm="YCK2 trial - teacher"'}})
 if(req.method==='GET'||req.method==='HEAD'){
   const res=await env.ASSETS.fetch(req)
   const out=new Response(res.body,res)
   for(const [name,value] of Object.entries(headers))out.headers.set(name,value)
   return out
 }
 if(url.pathname!=='/api/translate'||req.method!=='POST')return send(404,{})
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
 const {text,source}=input||{}
 if(![0,1].includes(source)||typeof text!=='string'||!text.trim())return send(400,{})
 const hit=termMatch(text,source)
 if(hit)return send(200,{translation:hit})
 const terms=schoolTerms.map(r=>({source:r[source+1],target:r[2-source]})).filter(t=>text.toLowerCase().includes(t.source.toLowerCase())).sort((a,b)=>b.source.length-a.source.length).filter((t,i,a)=>!a.slice(0,i).some(u=>u.source.includes(t.source)))
 const endpoint='https://'+ws+'.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions'
 const result=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(45000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'qwen-mt-plus',messages:[{role:'user',content:text}],translation_options:{source_lang:'auto',target_lang:source?'Traditional Chinese':'English',...(terms.length?{terms}:{})}})})
 if(!result.ok)return send(502,{})
 const translation=(await result.json()).choices?.[0]?.message?.content?.trim()
 if(!translation)return send(502,{})
 return send(200,{translation})
 }catch{return send(502,{})}
}}
