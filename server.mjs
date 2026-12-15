import './glossary.js'
import http from 'node:http'
import {readFile} from 'node:fs/promises'
const key=process.env.DASHSCOPE_API_KEY, ws=process.env.QWEN_WORKSPACE
const ready=!!key&&/^[-a-z0-9]+$/i.test(ws||'')
const origin='http://127.0.0.1:8787'
const files={'/':'index.html','/index.html':'index.html','/glossary.js':'glossary.js','/word.js':'word.js','/docx.js':'docx.js'}
http.createServer(async(req,res)=>{
 function send(status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 try{
 if(req.headers.host!=='127.0.0.1:8787')return send(403,{})
 const path=req.url.split('?')[0]
 if(req.method==='GET'&&Object.hasOwn(files,path)){
 let body=await readFile(new URL(files[path],import.meta.url))
 if(files[path]==='index.html')body=body.toString().replace('data-qwen="off"','data-qwen="'+(ready?'ready':'missing')+'"')
 res.writeHead(200,{'Content-Type':files[path].endsWith('.js')?'text/javascript':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'})
 return res.end(body)
 }
 if(path!=='/api/translate'||req.method!=='POST')return send(404,{})
 if(req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403,{})
 if(!ready)return send(503,{})
 let body=''
 req.setEncoding('utf8')
 for await(const chunk of req){body+=chunk;if(body.length>12000)return send(413,{})}
 const {text,source}=JSON.parse(body)
 if(![0,1].includes(source)||typeof text!=='string'||!text.trim())return send(400,{})
 const hit=termMatch(text,source)
 if(hit)return send(200,{translation:hit})
 const terms=schoolTerms.map(r=>({source:r[source+1],target:r[2-source]})).filter(t=>text.toLowerCase().includes(t.source.toLowerCase())).sort((a,b)=>b.source.length-a.source.length).filter((t,i,a)=>!a.slice(0,i).some(u=>u.source.includes(t.source)))
 const url='https://'+ws+'.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions'
 const result=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(45000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'qwen-mt-plus',messages:[{role:'user',content:text}],translation_options:{source_lang:'auto',target_lang:source?'Traditional Chinese':'English',...(terms.length?{terms}:{})}})})
 if(!result.ok)return send(result.status,{})
 const translation=(await result.json()).choices?.[0]?.message?.content?.trim()
 if(!translation)return send(502,{})
 send(200,{translation})
 }catch{send(502,{})}
}).listen(8787,'127.0.0.1',()=>console.log(origin,ready?'Qwen MT ready':'Local only: set QWEN_WORKSPACE and DASHSCOPE_API_KEY'))
