import {settings,translate} from './qwen.mjs'
import http from 'node:http'
import {readFile} from 'node:fs/promises'
const config=settings(process.env),ready=!!config
let recent=[]
function allow(){
 const now=Date.now()
 recent=recent.filter(t=>now-t<60000)
 if(recent.length>=30)return false
 recent.push(now)
 return true
}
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
 let input
 try{input=JSON.parse(body)}catch{return send(400,{})}
 return await translate(input,config,allow,send)
 }catch{send(502,{})}
}).listen(8787,'127.0.0.1',()=>console.log(origin,ready?'Qwen MT ready':'Local only: set QWEN_WORKSPACE and DASHSCOPE_API_KEY'))
