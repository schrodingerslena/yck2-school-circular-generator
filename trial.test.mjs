import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import worker,{DraftQuota} from './worker.mjs'

const origin='https://trial.invalid'
const env={TRIAL_PASSWORD:crypto.randomUUID(),QWEN_WORKSPACE:'ws-example',DASHSCOPE_API_KEY:'sk-'+crypto.randomUUID(),
 TRIAL_LIMIT:{limit:async()=>({success:true})},ASSETS:{fetch:async()=>new Response('editor')}}
const auth='Basic '+btoa('teacher:'+env.TRIAL_PASSWORD)
const get=(authorization='',bindings=env)=>worker.fetch(new Request(origin+"/teacher",{headers:{authorization}}),bindings)
const post=(text,source=0,headers={},bindings=env)=>worker.fetch(new Request(origin+'/api/translate',{
 method:'POST',headers:{authorization:auth,origin,'Content-Type':'application/json',...headers},body:JSON.stringify({text,source})}),bindings)
let calls=[]
let reply
globalThis.fetch=async(url,opts)=>{
 calls.push({url,...JSON.parse(opts.body)})
 return Response.json({choices:[{message:{content:reply},finish_reason:'stop'}]})
}

test('auth, origin and fail-closed configuration',async()=>{
 assert.equal((await get()).status,401)
 assert.equal((await get(auth,{})).status,503)
 assert.equal(await (await get(auth)).text(),'editor')
 assert.equal((await post('本校',0,{authorization:'bad'})).status,401)
 assert.equal((await post('本校',0,{origin:'https://other.invalid'})).status,403)
 assert.equal((await post('本校',0,{},{...env,TRIAL_LIMIT:{limit:async()=>({success:false})}})).status,429)
 assert.equal((await post('文'.repeat(2001))).status,413)
 assert.equal((await post('學生姓名：測試')).status,422)
 assert.equal(calls.length,0)
})
test('all exact glossary entries resolve offline in both directions',async()=>{
 for(const [,zh,en] of schoolTerms){
  assert.equal((await (await post(zh)).json()).translation,en)
  assert.equal((await (await post(en,1)).json()).translation,zh)
 }
 assert.equal(calls.length,0)
})
test('mock Singapore MT requests, school venue and numeric restoration',async()=>{
 reply='Meet in the School Library on YCKREF1X at YCKREF2X. Fee YCKREF3X. Call YCKREF4X.'
 const r=await post('請於18/12/2026 YCKREF 到學校圖書館。')
 assert.equal(r.status,422)
 const out=await (await post('請於18/12/2026 09:30 到學校圖書館，費用 HK$20，電話 25518285。')).json()
 assert.equal(out.translation,'Meet in the School Library on 18/12/2026 at 09:30. Fee HK$20. Call 25518285.')
 const req=calls.at(-1)
 assert.equal(req.url,'https://ws-example.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions')
 assert.equal(req.model,'qwen-mt-plus')
 assert.equal(req.translation_options.target_lang,'English')
 assert.ok(req.translation_options.terms.some(t=>t.target==='School Library'))
 assert.ok(!req.messages[0].content.includes('25518285'))
 reply='請於 YCKREF1X 到學校圖書館。'
 assert.equal((await (await post('Meet at the School Library at 10:00.',1)).json()).translation,'請於 10:00 到學校圖書館。')
 assert.equal(calls.at(-1).translation_options.target_lang,'Traditional Chinese')
})
test('reject changed numbers, missing placeholders and wrong school venue',async()=>{
 reply='Room 23'
 for(const line of ['課室 32','集合時間 09:30','請到學校圖書館 23'])assert.equal((await post(line)).status,422)
})
test('static build and Pages remain separate and secret-free',async()=>{
 assert.match(await readFile('index.html','utf8'),/data-qwen="off"/)
 assert.match(await readFile('public/index.html','utf8'),/data-qwen="off"/)
 for(const file of await readdir('public'))assert.doesNotMatch(await readFile('public/'+file,'utf8'),/DASHSCOPE_API_KEY|TRIAL_PASSWORD|sk-ws-[\w.-]{16}/)
})

test('Singapore fallback is DNS-only and does not follow redirects or expose diagnostics',async t=>{
 const mock=globalThis.fetch
 t.after(()=>{globalThis.fetch=mock})
 let hosts=[]
 globalThis.fetch=async(url,opts)=>{
   hosts.push(new URL(url).hostname)
   assert.equal(opts.redirect,'manual')
   if(hosts.length===1)throw new Error('DNS lookup failed')
   return Response.json({choices:[{message:{content:'Please assemble.'}}]})
 }
 assert.equal((await (await post('請集合。')).json()).translation,'Please assemble.')
 assert.deepEqual(hosts,['ws-example.ap-southeast-1.maas.aliyuncs.com','dashscope-intl.aliyuncs.com'])
 let count=0
 globalThis.fetch=async()=>{count++;throw new Error(env.DASHSCOPE_API_KEY)}
 assert.deepEqual(await (await post('請集合。')).json(),{error:'connection'})
 globalThis.fetch=async()=>{count++;return Response.redirect('https://example.invalid/')}
 assert.deepEqual(await (await post('請集合。')).json(),{error:'upstream-302'})
 assert.equal(count,2)
})

test('drafting requires quota, limits input and returns only reviewed fields',async()=>{
 const data={language:'zh-HK',style:'notice',title:'頒獎典禮',purpose:'陪同同學出席',target:'中一',action:''}
 let calls=0
 const AI={run:async(model,options)=>{
   calls++
   assert.ok(!JSON.stringify(options).includes('unrelated'))
   return {response:'{"opening":"本校將安排中一同學出席頒獎典禮。","closing":"請鼓勵孩子分享見聞。"}'}
 }}
 let record
 const counter=new DraftQuota({blockConcurrencyWhile:fn=>fn(),storage:{get:async()=>record,put:async(k,v)=>{record=v}}})
 const DRAFT_QUOTA={idFromName:x=>x,get:()=>counter}
 const request=(patch={},authorization=auth,bindings={AI})=>worker.fetch(new Request(origin+'/api/draft',{method:'POST',headers:{origin,authorization,'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json'},body:JSON.stringify({...data,...patch})}),{...env,DRAFT_QUOTA,...bindings})
 assert.equal((await request({},'',{AI,DRAFT_QUOTA:null})).status,503)
 assert.equal((await request({purpose:'學號 12'})).status,422)
 assert.equal((await request({purpose:''})).status,400)
 assert.equal((await request({},auth,{AI,TRIAL_LIMIT:{limit:async()=>({success:false})}})).status,429)
 assert.equal(calls,0)
 assert.equal((await (await request({extra:'unrelated'})).json()).closing,'請鼓勵孩子分享見聞。')
 assert.equal((await request({},auth,{AI:{run:async()=>({response:'bad'})}})).status,502)
 for(let n=97;n>=0;n--)assert.equal((await (await request({},'')).json()).remaining,n)
 const before=calls
 assert.equal((await request({},'')).status,429)
 assert.equal(calls,before)
 record.day--
 const independent={AI,TRIAL_PASSWORD:'',QWEN_WORKSPACE:'',DASHSCOPE_API_KEY:''}
 assert.equal((await (await request({},'',independent)).json()).remaining,99)
 assert.equal((await get(auth,{...env,...independent})).status,503)
 assert.equal((await post('校務',0,{}, {...env,...independent})).status,503)
 assert.equal((await request({},'',{AI,TRIAL_LIMIT:null})).status,503)
})

test('anonymous trial and authenticated editor are separate',async()=>{
 const bindings={...env,ASSETS:{fetch:async()=>new Response(await readFile('public/index.html','utf8'))}}
 const page=await worker.fetch(new Request(origin),{ASSETS:bindings.ASSETS})
 assert.equal(page.status,200)
 assert.match(await page.text(),/data-qwen="off"/)
 assert.match(await (await get(auth,bindings)).text(),/data-qwen="ready"/)
 assert.equal((await post('校務',0,{authorization:''})).status,401)
})

test('draft format recovery uses one quota slot and reviews both outputs',async()=>{
 const {draft}=await import('./draft.mjs')
 const data={language:'zh-HK',style:'notice',title:'數學日',purpose:'摺紙',target:'中一',action:''}
 const good={opening:'本校舉辦數學日。',closing:'請鼓勵子女分享心得。'}
 async function run(outputs,status,count){
   let used=0,calls=0
   const AI={run:async(m,p)=>{
     if(!calls)assert.equal(p.response_format.type,'json_schema')
     return outputs[calls++]
   }}
   const result=await draft(data,{...env,AI},(status,body)=>({status,body}),async()=>++used===1)
   assert.equal(used,1)
   assert.equal(calls,count)
   assert.equal(result.status,status)
   if(status===200)assert.deepEqual(result.body,good)
 }
 await run([{response:good}],200,1)
 await run([{response:'**開頭：** 本校舉辦數學日。\n**結尾：** 請鼓勵子女分享心得。'}],200,1)
 await run([{response:'<think>unfinished'},{response:'OPENING: 本校舉辦數學日。\nCLOSING: 請鼓勵子女分享心得。'}],200,2)
 await run([{response:'{"opening":"abc'},{response:'opening: only'}],502,2)
 await run([{response:'bad'},{response:{...good,closing:'請於9時到達。'}}],422,2)
})
