import {randomUUID} from 'node:crypto'
import {clean,restricted,unavailable,keyOf,trace,paperQuery} from './core.js'
import {designFor} from './design.js'
import {rowsFor} from './china.js'
import {official} from './prices.js'
import {marketPages} from './sourcing.js'
import {domesticPage} from './cn-live.js'
import {synthesize} from './model.js'
const fail=userMessage=>{throw Object.assign(Error(userMessage),{userMessage})}
const ttl=600000
const purchaseNote='原文 PMC13352262 明列向 G-Biosciences 购买 786-572，并另述 BCA 定量。采购记录单独展示，不据此统计产品使用次数。'
const checkedNote='人工核对的开放全文 PMC12738067 列出厂商和 23235，属于备选方案，不能计作实际使用。'
const riskMessage='请输入简短的常规分析关键词或选择已收录的产品。'
// The cache contains only public data. No raw vendor pages, project goals,
// model text, or one-shot tokens are cached between separate panel requests.
class PublicCache{
  values=new Map()
  read(key){
    const row=this.values.get(key)
    if(!row||row.until<=Date.now()){this.values.delete(key);return null}
    return row.value
  }
  write(key,value){
    this.values.delete(key)
    if(this.values.size>=80)this.values.delete(this.values.keys().next().value)
    this.values.set(key,{value,until:Date.now()+ttl})
  }
}
function tidyLit(data,term,product){
  const query=data.literature?.query||paperQuery(term,product)
  const all=data.literature?.results||[]
  const results=all.filter(x=>!restricted(x.title)).map(x=>({...x,doi:typeof x.doi==='string'?x.doi.slice(0,150):undefined,journal:x.journal?.slice(0,150)}))
  return {query,source:data.literature?.source||'Europe PMC',note:data.literature?.note,primaryLink:data.literature?.primaryLink,link:data.literature?.link||'https://europepmc.org/search?query='+encodeURIComponent(query),hitCount:data.literature?.hitCount,
    checkedAt:new Date().toISOString(),error:data.literatureError,checks:data.literature?.openTextCheck,
    results,filtered:all.length-results.length}
}
export function createRunner({host,products,evidence,china,lookup,price=official,supplier=domesticPage,model=synthesize}){
  const cache=new PublicCache(),tickets=new Map()
  // A retry reads only registered China price sources from a prior receipt.
  // Reuse successful observations verbatim, preserving their timestamps.
  const complete=(source,r)=>r?.state==='verified'&&source.packs.every(pack=>r.packs?.some(x=>x.size===pack.size))
  const missedOfficial=p=>p.current?.state!=='verified'&&p.packs.length===1&&p.packs[0].region==='CN'&&p.packs[0].currency==='CNY'&&p.packs[0].price>0
  const retryCount=rows=>rows.reduce((n,p)=>n+Number(missedOfficial(p))+marketPages(p,china).filter(d=>!complete(d,p.market.find(x=>x.id===d.id))).length,0)
  const expired='原查询已过期或已使用，请点「刷新证据」重新核对。'
  const remember=(data,until)=>{
    const now=Date.now()
    for(const [id,t] of tickets)if(t.expiry<=now)tickets.delete(id)
    if(tickets.size>=16)tickets.delete(tickets.keys().next().value)
    const ticket=randomUUID()
    const record={data,expiry:until||now+ttl}
    tickets.set(ticket,record)
    const timer=setTimeout(()=>tickets.delete(ticket),Math.max(1,record.expiry-now))
    timer.unref?.()
    return ticket
  }
  return async function run(input,signal=AbortSignal.timeout(95000)){
    const started=Date.now()
    signal.throwIfAborted()
    if(input?.op==='synthesize'){
      const entry=tickets.get(input.ticket)
      if(!entry||entry.expiry<=started)fail('本次证据已过期或已综合，请重新核对。')
      tickets.delete(input.ticket) // consume before any await, including failed calls
      return model(host,entry.data,signal)
    }
    const retry=input?.op==='retryPurchase'
    const original=retry?tickets.get(input.ticket):null
    if(retry&&(!original||original.expiry<=started||original.data.mode!=='products'||!original.data.retryCount))fail(expired)
    if(retry)input={op:'products',keys:original.data.rows.map(keyOf),refresh:true,ticket:input.ticket}
    const keep=value=>{reused++;return value?.state==='verified'?{...value,reused:true}:value}
    const refresh=input?.refresh===true
    const stop=AbortSignal.any([signal,AbortSignal.timeout(19500)])
    let reused=0,requests=0
    const memo=async(key,task,good)=>{
      const force=refresh||input.refreshPrices===true&&!key.startsWith('l:')
      const existing=!force&&cache.read(key)
      if(existing)return keep(existing)
      requests++
      // Invalidate *before* the task. A transport error or cancellation may
      // throw without a result, and must not revive an earlier price on retry.
      if(force)cache.values.delete(key)
      const result=await task()
      if(good(result))cache.write(key,result)
      return result
    }
    const lit=(term,p)=>memo('l:'+(p?keyOf(p):term),async()=>{
      try{
        const raw=await lookup({query:term,manufacturer:p?.brand||'',literature:true},{signal:stop,fast:true})
        return tidyLit(JSON.parse(raw),term,p)
      }catch{signal.throwIfAborted();return tidyLit({literatureError:'文献连接超时或结果不完整，不能推断无文献。'},term,p)}
    },l=>!l.error&&(!l.checks||l.checks.requested===0||l.checks.readable>0))
    let data
    // The detail card reads the same public evidence as the multi-product
    // panel, without fetching a price, minting a review ticket or calling AI.
    if(input?.op==='literature'){
      const p=products.find(row=>keyOf(row)===input.key)
      if(!p||restricted(p.name))fail(riskMessage)
      const result=await lit(p.sku,p)
      signal.throwIfAborted()
      return {...result,reused:reused>0}
    }
    if(input?.op==='products'){
      const keys=input.keys
      if(!Array.isArray(keys)||keys.length<1||keys.length>4||!keys.every(k=>typeof k==='string'&&k.length<=140))fail(riskMessage)
      const picked=[...new Set(keys)].map(k=>products.find(p=>keyOf(p)===k))
      if(picked.some(p=>!p||restricted(p.name)))fail(riskMessage)
      // Official links are bundled data. Never accept a URL from the client.
      const seen=new Map()
      // Share the bounded page text for this batch only. Response.clone()
      // can leave a failed request waiting for cancellation on another branch.
      // Only reviewed item pages. Never relay the query, address, filters or goal.
      // Limit concurrent seller reads without serialising official and paper checks.
      let slots=3
      const queued=[]
      const shop=async source=>{
        if(!slots)await new Promise(resolve=>queued.push(resolve))
        else slots--
        try{
          const res=await memo('cn:'+source.id,()=>supplier(source,stop,fetch,seen),x=>complete(source,x))
          signal.throwIfAborted()
          return {...res,id:source.id}
        }catch{
          signal.throwIfAborted()
          return {id:source.id,state:'failed',date:new Date().toISOString(),note:'本轮渠道未能核实'}
        }finally{
          if(queued.length)queued.shift()()
          else slots++
        }
      }
      try{
        const rows=await Promise.all(picked.map(async p=>{
          const old=original?.data.rows.find(r=>keyOf(r)===keyOf(p))
          if(retry&&!old)fail(expired)
          const [current,papers,market]=await Promise.all([
            old&&!missedOfficial(old)?keep(old.current):memo('p:'+keyOf(p),()=>price(p,stop,fetch,seen),r=>r.state==='verified'),
            old?keep(old.lit):lit(p.sku,p),
            Promise.all(marketPages(p,china).map(source=>{
              const prior=old?.market.find(x=>x.id===source.id)
              return complete(source,prior)?keep(prior):shop(source)
            }))
          ])
          signal.throwIfAborted()
          const {brand,name,sku,packs,url,note,checked,rrid,applications}=p
          return {brand,name,sku,packs,url,note,checked,rrid,applications,current,market,lit:papers,
            reviewed:trace(p,evidence),domestic:rowsFor(china.rows,brand,sku).slice(0,3),
            ...(sku==='23235'&&brand==='Thermo Fisher'?{fact:checkedNote,referenceUrl:'https://pmc.ncbi.nlm.nih.gov/articles/PMC12738067/'}:sku==='786-572'&&brand==='G-Biosciences'?{fact:purchaseNote,referenceUrl:'https://pmc.ncbi.nlm.nih.gov/articles/PMC13352262/'}:{})}
        }))
        data={mode:'products',rows,retryCount:retryCount(rows)}
      }finally{
        seen.clear()
      }
    }else if(input?.op==='design'){
      if(typeof input.goal!=='string'||input.goal.length>800||typeof input.term!=='string'||input.term.length>110)fail(riskMessage)
      const goal=clean(input.goal),term=clean(input.term)
      if(restricted(goal+' '+term))fail(unavailable)
      const guide=designFor(goal)
      if(!guide||!term||!/^[a-zA-Z0-9\u3400-\u9fff /.-]+$/u.test(term))fail('请使用公开英文关键词或常规分析名词，其他目标可用 DSH 文献设计。')
      const articles=await lit(term)
      data={mode:'design',goal,guide,lit:articles}
    }else fail(riskMessage)
    signal.throwIfAborted()
    if(input.noTicket===true)return data
    if(retry){
      if(tickets.get(input.ticket)!==original||original.expiry<=Date.now())fail(expired)
      tickets.delete(input.ticket)
    }
    const ticket=remember(data,original?.expiry)
    const selected=host.agentDefaultModel.currentSelection()
    return {...data,ticket,model:selected?.model,effort:selected?.reasoningEffort,ms:Date.now()-started,reused,requests}
  }
}
