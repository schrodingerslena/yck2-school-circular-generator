import './glossary.js'

export function settings(env){
 const key=env.DASHSCOPE_API_KEY?.trim(), ws=env.QWEN_WORKSPACE?.trim()
 if(!/^sk-(?!sp-)[!-~]+$/.test(key||'')||!/^[a-z0-9][-a-z0-9]{0,61}[a-z0-9]$/i.test(ws||''))return null
 return {key,url:'https://'+ws+'.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions'}
}

// Do not forward obvious identifiers. Free text still requires teacher review.
const privateData=/[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b[A-Z]{1,2}\d{6}\([0-9A]\)|(?:學生姓名|學號|student (?:name|id))\s*[:：]\s*[^_\s]|sk-(?:ws-|sp-)?[\w.-]{20,}/i
const digits=s=>(s.normalize('NFKC').match(/\d+/g)||[]).sort().join(',')
const normalize=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ')

export async function translate(input,config,allow,send){
 const {text,source}=input||{}
 if(![0,1].includes(source)||typeof text!=='string'||!text.trim())return send(400,{})
 if(text.length>2000)return send(413,{})
 const hit=termMatch(text,source)
 if(hit)return send(200,{translation:hit,provider:'glossary'})
 if(privateData.test(text)||/YCKREF/i.test(text))return send(422,{error:'private'})
 // Preserve phone numbers, currency, numeric dates and clock times verbatim.
 const refs=[]
 const content=text.replace(/(?:\+?852[ -]?)?\d{4}[ -]?\d{4}(?!\d)|(?:HK|US)?\$\s*[\d,]+(?:\.\d+)?|\d{1,4}[-/]\d{1,2}[-/]\d{1,4}|\d{1,2}[:：]\d{2}/gi,
   value=>'YCKREF'+refs.push(value)+'X')
 if(!/[a-z\u3400-\u9fff]/i.test(content.replace(/YCKREF\d+X/g,'')))return send(200,{translation:text,provider:'local'})
 const terms=schoolTerms.map(r=>({source:r[source+1],target:r[2-source]}))
   .filter(t=>normalize(content).includes(normalize(t.source)))
   .sort((a,b)=>b.source.length-a.source.length)
   .filter((t,i,a)=>!a.slice(0,i).some(u=>normalize(u.source).includes(normalize(t.source))))
   .slice(0,24)
 const options={source_lang:source?'English':'Traditional Chinese',target_lang:source?'Traditional Chinese':'English',
   domains:'Formal secondary school circulars for parents in Hong Kong. Use Hong Kong terminology and British spelling in English. Keep YCKREF codes unchanged.',
   ...(terms.length?{terms}:{})}
 const allowed=await allow().catch(()=>null)
 if(allowed===null)return send(503,{error:'rate-limiter'})
 if(!allowed)return send(429,{})
 const body=JSON.stringify({model:'qwen-mt-plus',messages:[{role:'user',content}],translation_options:options})
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),45000)
 let result
 try{
   const request=url=>fetch(url,{method:'POST',redirect:'manual',signal:controller.signal,
     headers:{Authorization:'Bearer '+config.key,'Content-Type':'application/json'},body})
   try{result=await request(config.url)}
   catch(e){
     // Only retry explicit pre-connection DNS failures at Alibaba's Singapore endpoint.
     if(controller.signal.aborted||!/DNS|ENOTFOUND|getaddrinfo|resolve host/i.test(e.message))throw e
     result=await request('https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions')
   }
 }catch(e){return send(502,{error:controller.signal.aborted?'timeout':'connection'})}
 finally{clearTimeout(timer)}
 if(!result.ok){
   const fault=await result.json().catch(()=>null)
   const code=fault?.error?.code||fault?.code
   const known=['InvalidApiKey','AccessDenied','Arrearage','AccountOverdue','ModelAccessDenied','ModelNotFound','InvalidParameter','FreeTierOnly','AllocationQuota.FreeTierOnly','AccessDenied.Unpurchased','InvalidAccessKeyId.NotFound','Unauthorized','ModelServiceNotActivated','ServiceNotActivated','Forbidden','PermissionDenied','WorkspaceAccessDenied','InvalidAccessKeyId','InvalidApiKeyError','ModelNotActivated','InsufficientBalance']
   const error=known.includes(code)?code:'upstream'
   return send(result.status===429?429:502,{error:error+'-'+result.status})
 }
 const choice=(await result.json().catch(()=>null))?.choices?.[0]
 let translation=choice?.message?.content?.trim()
 if(!translation||choice.finish_reason&&choice.finish_reason!=='stop'||translation.includes(config.key))return send(502,{error:'invalid-response'})
 const unsafe=()=>send(422,{error:'check'})
 for(let i=0;i<refs.length;i++){
   const tag='YCKREF'+(i+1)+'X'
   if(translation.split(tag).length!==2)return unsafe()
   translation=translation.replace(tag,()=>refs[i])
 }
 // Compare residual digits after accounting for terms such as 中一 ↔ Form 1.
 let before=normalize(text),after=normalize(translation)
 for(const t of terms){
   const from=normalize(t.source),to=normalize(t.target)
   if(!before.includes(from))continue
   if(!after.includes(to)&&['學校圖書館','有蓋操場','學校有蓋操場','香港薄扶林置富徑一號','120音樂中心','香港青年協會賽馬會M21媒體空間'].includes(source?t.target:t.source))return unsafe()
   if(after.includes(to)){before=before.replaceAll(from,'');after=after.replaceAll(to,'')}
 }
 if(/YCKREF/i.test(translation)||digits(before)!==digits(after)||!(source?/[\u3400-\u9fff]/:/[a-z]/i).test(translation))return unsafe()
 return send(200,{translation,provider:'qwen-mt-plus'})
}
