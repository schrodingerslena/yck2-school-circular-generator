import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises'
await mkdir('public',{recursive:true})
for(const name of ['glossary.js','docx.js','docx-license.txt','word.js'])
 await copyFile(name,'public/'+name)
const page=await readFile('index.html','utf8')
if(!page.includes('data-qwen="off"'))throw Error('Missing provider switch')
await writeFile('public/index.html',page.replace('<html ','<html data-drafting="on" ').replace('<option value=qwen></option>','<option value=qwen hidden disabled></option>').replace('id=provider onchange','id=provider hidden onchange'))
