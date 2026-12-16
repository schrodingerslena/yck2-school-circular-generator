async function word(both=false,selected=lang){
 try{
 const {Paragraph,TextRun,ImageRun,Table,TableRow,TableCell,Document,Packer}=docx
 const file=(refNumber()||'Draft')+'.'+(d.title[both?0:selected]||'Circular').replace(/[\\/:*?"<>|\r\n]/g,' ').trim().slice(0,90)+(both?'_ZH_EN':selected?'_EN':'_ZH')+'.docx'
 const children=[],head=Uint8Array.from(atob(document.querySelector('#paper img').src.split(',')[1]),c=>c.charCodeAt(0))
 function para(t,alignment='left',bold=false,keepNext=false){
 return new Paragraph({alignment,keepNext,keepLines:true,spacing:{after:78,line:276},children:t.split('\n').map((text,i)=>new TextRun({text,break:i?1:0,bold,font:{ascii:'Times New Roman',hAnsi:'Times New Roman',eastAsia:'PMingLiU',cs:'Times New Roman'},size:22}))})}
 function addNode(n,keep=false){
 if(n.nodeType===3){if(n.textContent.trim())children.push(para(n.textContent));return}
 if(n.tagName==='IMG')children.push(new Paragraph({children:[new ImageRun({type:'png',data:head,transformation:{width:500,height:110}})]}))
 else if(n.tagName==='TABLE'){const width=both?9636:lang?9636:10466;const count=n.rows[0].cells.length;const widths=n.className==="grid"?Array(count).fill(Math.floor(width/count)):n.rows[0].cells.length===4?[2040,1940,1940,3800]:[lang?2550:1985,width-(lang?2550:1985)];children.push(new Table({width:{size:width,type:'dxa'},columnWidths:widths,rows:Array.from(n.rows,(r,ri)=>new TableRow({tableHeader:ri===0&&n.className==="grid",cantSplit:true,children:Array.from(r.cells,(c,i)=>new TableCell({width:{size:widths[i],type:'dxa'},children:[para(c.innerText,"left",ri===0&&n.className==="grid")]}))}))}))}
 else if(n.className==='slip'){children.push(new Paragraph({pageBreakBefore:!n.previousElementSibling,keepNext:true,border:{bottom:{style:'dashed',size:5,color:'666666'}},spacing:{after:100}}));Array.from(n.children).forEach((e,i)=>addNode(e,i<n.children.length-1))}
 else if(n.innerText)children.push(para(n.innerText,n.className==='r'?'right':n.className==='c'||n.tagName==='FOOTER'?'center':'left',n.className==='sub'||!!n.querySelector('b'),keep))
 }
 const previous=lang
 try{
  for(const version of (both?[0,1]:[selected])){
   if(lang!==version){lang=version;preview()}
   if(both&&version===1)children.push(new Paragraph({children:[new docx.PageBreak()]}))
   for(const page of $('paper').children)for(const node of page.childNodes)addNode(node)
  }
 }finally{if(lang!==previous){lang=previous;preview()}}
 const doc=new Document({styles:{default:{document:{run:{font:{ascii:'Times New Roman',hAnsi:'Times New Roman',eastAsia:'PMingLiU',cs:'Times New Roman'},size:22}}}},sections:[{properties:{page:{size:{width:11906,height:16838},margin:{left:both||selected?1134:720,right:both||selected?1134:720,top:both||!lang?720:567,bottom:425}}},children}]})
 const a=document.createElement('a');a.href=URL.createObjectURL(await Packer.toBlob(doc));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }catch(err){tell('匯出失敗，請重新載入或選擇列印 / PDF');console.error(err)}
}