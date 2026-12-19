// Only link to an identifier that agrees in both the index and BioC record.
// No URLs or article markup from model input are used to build these anchors.
function locateCards(block){
  try{
    const raw=block.content.filter(x=>x?.type==='text').map(x=>x.text).join('')
    if(raw.length>160000)return []
    const data=JSON.parse(raw)
    const lit=data?.literature
    if(lit?.mode!=='manufacturer+sku'||!Array.isArray(lit.results))return []
    return lit.results.flatMap(item=>{
      const lead=item?.productLead
      if(!item?.openAccess||!lead||typeof lead.pmcid!=='string'||!/^PMC[1-9][0-9]{0,10}$/.test(lead.pmcid)||
        item.pmcid!==lead.pmcid||!['方法','表格'].includes(lead.section)||
        !Number.isSafeInteger(lead.passageOffset)||lead.passageOffset<0||
        ![lead.brandTerm,lead.sku].every(t=>typeof t==='string'&&t.trim()&&t.length<=125))return []
      return [{pmcid:lead.pmcid,section:lead.section,offset:lead.passageOffset,brand:lead.brandTerm,sku:lead.sku}]
    }).slice(0,2)
  }catch{return []}
}
// Accept only the host's structured response to reagent_lookup. Seller links
// will be rebuilt from the local source catalog when rendering.
function chinaCard(block){
  try{
    const raw=block.content.filter(x=>x?.type==='text').map(x=>x.text).join('')
    if(raw.length>150000)return null
    const data=JSON.parse(raw)
    if(data?.antibodyReceipt===1&&typeof data.query==='string'&&data.query.length<=125&&Array.isArray(data.results))
      return {kind:'ab-results',seq:block.seq,query:data.query,matched:data.results.length}
    if(data?.chinaReceipt!==1)return null
    if(data?.warehouse&&typeof data.warehouse.query==='string'&&data.warehouse.query.length<=125&&!data?.products?.length)
      return {kind:'open-results',seq:block.seq,query:data.warehouse.query,matched:Number(data.warehouse.packages)||0}
    const {province='',city='',customer=''}=data.location||{}
    if([province,city,customer].some(t=>typeof t!=='string'||t.length>25))return null
    const location={province,city,customer,order:typeof data.location?.order==='string'?data.location.order.slice(0,22):undefined}
    if(!data.matched&&typeof data.subject==='string'&&data.subject.length<90){
      return {kind:'cn-routes',seq:block.seq,location,subject:data.subject}
    }
    if(!Array.isArray(data.products)||!data.products.length||data.products.length>4)return null
    const list=data.products.filter(p=>typeof p?.sku==='string'&&typeof p.brand==='string'&&Array.isArray(p?.domestic?.cny))
    if(list.length)return {kind:'cn-routes',seq:block.seq,location,list}
  }catch{}
  return null
}
// DSH's own turn-local snapshot contains direct and PTC results, including
// hidden calls in collapsed process groups. Keep all state local to that turn.
export function collectCards(nodes, throughSeq=Infinity){
  const seen=new Set(), results=new Map()
  const stack=(nodes??[]).map(n=>n?.root)
  while(stack.length){
    const block=stack.pop()
    if(!block || seen.has(block))continue
    seen.add(block)
    if(Array.isArray(block.subCalls))for(const child of block.subCalls)stack.push(child)
    if(block.kind!=='tool-result'||block.isError||!Number.isSafeInteger(block.seq)||block.seq>throughSeq)continue
    if(!Array.isArray(block.content))continue
    if(block.name==='reagent_lookup'){
      const leads=locateCards(block)
      const card=chinaCard(block)
      if(card)results.set(block.seq,card)
      else if(leads.length)results.set(block.seq,{kind:'product-leads',seq:block.seq,leads})
    }else if(['reagent_list','reagent_quotes'].includes(block.name))results.set(block.seq,block)
  }
  const output=[...results.values()].sort((a,b)=>a.seq-b.seq)
  const covered=output.flatMap(o=>o.kind==='cn-routes'?(o.list?.map(v=>v.brand+' / '+v.sku)||[o.subject]):[])
  return output.map(o=>covered.length&&o.name==='reagent_quotes'?{...o,covered}:o)
}
