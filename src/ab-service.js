import { fetchAtlas,fetchRegistry } from './atlas.js'
import {lookupPlan,historyCard} from './ab-sources.js'
import {priceRows} from './ab-evidence.js'
import { applicationList,citedCount,targetNames,abSearch,abTerm,mergeProfiles as merge,profileKey,normalizeProfile,safePaper,cardLimit,withinPayload } from './antibodies.js'
import { publicTerm,fold } from './warehouse-data.js'

const sort=(a,b)=>Number(!a.images.length)-Number(!b.images.length)||b.papers.filter(p=>p.kind!=='candidate').length-a.papers.filter(p=>p.kind!=='candidate').length
export function createAntibodies({archive,cards,lookup,catalog,atlas=fetchAtlas,registry=fetchRegistry}){
  const recent=new Map(),pending=new Map(),batches=new Map()
  // Keep a bounded working set for "load more" when SSH is offline, slow,
  // or disabled. This is never a substitute for a confirmed save receipt.
  const keepBatch=(query,profiles,sources)=>{
    const k=fold(query)
    batches.delete(k)
    if(batches.size>=6)batches.delete(batches.keys().next().value)
    if(profiles.length)batches.set(k,{profiles,at:Date.now(),sources})
  }
  function previews(input,query,signal){
    const token=input.run
    if(typeof token!=='string'||!/^[a-z0-9-]{16,66}$/i.test(token)||pending.size>=16||pending.has(token))return
    const tracker={query,revision:0,cards:[]}
    pending.set(token,tracker)
    return {send:batch=>{
      if(signal.aborted||!batch.length)return
      tracker.cards=withinPayload(merge([...tracker.cards,...batch]))
      tracker.revision++
    },end:()=>pending.delete(token)}
  }
  const remember=profiles=>{
    for(const card of profiles){
      const id=profileKey(card)
      recent.delete(id)
      if(recent.size>=100)recent.delete(recent.keys().next().value)
      recent.set(id,card)
    }
  }
  const missing='未找到这支抗体的来源，请重新检索货号。'
  async function verify(card,signal){
    const {sku,brand}=card
    const current=JSON.parse(await lookup({query:sku,manufacturer:brand,literature:true},{fast:true,productScope:card,signal}))
    const result=current.literature
    if(!result)return {card,error:current.literatureError||'没有读到文献库，已保留旧记录。'}
    const samples=result.results.map(p=>safePaper({...p,kind:p.productLead?'nearby':'candidate',offset:p.productLead?.passageOffset})).filter(Boolean)
    // Keep the curated and Atlas citations first, never promote a keyword hit.
    const list=[...card.papers.filter(p=>p.kind!=='candidate'),...samples.filter(p=>p.kind==='nearby'),...samples.filter(p=>p.kind==='candidate')]
    const seen=new Set()
    const papers=list.filter(x=>{
      const ids=[x.pmid,x.pmcid,fold(x.title)].filter(Boolean)
      if(ids.some(id=>seen.has(id)))return false
      for(const id of ids)seen.add(id)
      return true
    }).slice(0,14)
    const index={hits:result.hitCount,date:new Date().toISOString(),source:result.source||'Europe PMC'}
    return {card:normalizeProfile({...card,papers,index}),checked:result.openTextCheck?.readable||0,sampled:samples.length}
  }
  async function storefront({query,plan,previous,local,input,signal,start,notify}){
    const force=input.refresh===true
    const keys=plan.only
    const last=batches.get(fold(query))
    const batch=last&&Date.now()-last.at<1800000?last:null
    if(batch&&input.expand===true&&!keys)previous={...previous,cards:merge([...previous.cards,...batch.profiles]),stamp:previous.stamp||new Date(batch.at).toISOString()}
    const priorMatch=previous.cards.filter(c=>c.gene&&(!keys||keys.some(k=>profileKey(k)===profileKey(c))))
    const priorGene=new Set(priorMatch.map(c=>c.gene))
    const approved=catalog.localIdentity?.(plan)
    if(approved)plan=approved
    else if(!force&&!keys&&priorGene.size===1&&previous.stamp&&priorMatch.some(c=>c.store)){
      const gene=priorMatch[0].gene
      plan={...plan,gene,names:[...targetNames(gene),plan.term]}
    }else plan=await catalog.resolve(plan,signal)
    if(plan?.choices)return {query,cards:[],source:'ambiguous',choices:plan.choices,choiceCount:plan.choiceCount,
      receipt:{state:'unresolved'},ms:Date.now()-start,requests:0}
    if(!plan?.gene)return
    const canonical=plan.gene
    const matches=c=>c.gene===canonical&&(!keys||keys.some(k=>profileKey(k)===profileKey(c)))
    const canonicalData=!keys&&fold(canonical)!==fold(query)&&!priorMatch.some(matches)?await archive.profiles(canonical):{cards:[]}
    const stored=merge([...previous.cards,...canonicalData.cards].filter(matches))
    const old=merge([...cards.filter(matches),...stored].map(historyCard))
    if(stored.length)notify?.send(stored.map(historyCard))
    const atlasStored=stored.filter(c=>c.id)
    const reuse=!force&&!!atlasStored.length&&atlasStored.every(c=>Date.now()-Date.parse(c.date)<86400000)
    let atlasFailed=false
    const expand=!!(input.expand===true&&!keys&&stored.some(c=>c.store))
    const skipAtlas=expand||keys&&!keys.some(c=>c.id)
    const hp=skipAtlas||reuse?Promise.resolve([]):Promise.resolve().then(()=>atlas(keys?.[0]?.id||canonical,signal)).then(list=>list.filter(matches)).catch(()=>{
      signal.throwIfAborted();atlasFailed=true;return []
    })
    const send=items=>notify?.send(items.filter(matches))
    hp.then(send).catch(()=>{})
    const gathered=await catalog.search({plan,previous:old,refresh:force,signal,atlasRows:hp,progress:send,expand})
    const fromAtlas=await hp
    signal.throwIfAborted()
    const sources=gathered.sources.map(src=>{
      const before=batch?.sources.find(s=>s.id===src.id)
      return src.cached&&!expand&&before?.remaining&&!src.remaining?{...src,remaining:before.remaining,available:before.available}:src
    })
    if(!skipAtlas)sources.push({id:'hpa',label:'Human Protein Atlas',cached:reuse,found:reuse?atlasStored.length:fromAtlas.length,failed:Number(atlasFailed)})
    const combined=merge([...old,...fromAtlas,...gathered.cards.filter(matches)])
    const weight=c=>Number(!!c.store&&!c.store.merchant)*25+Number(c.images.some(i=>i.vendor))*20+Math.min(8,citedCount(c))*4+Number(priceRows(c).some(r=>r.price))*20+Math.min(c.images.length,5)*2+Number(!!c.rrid)
    const list=combined.sort((a,b)=>weight(b)-weight(a)||a.brand.localeCompare(b.brand)||a.sku.localeCompare(b.sku))
    // Keep at least one item per supplier before applying the envelope limit.
    const distinct=[]
    for(const r of list)if(!distinct.some(c=>c.brand===r.brand))distinct.push(r)
    const profiles=withinPayload([...distinct,...list.filter(c=>!distinct.includes(c))],386000)
    const hasIndex=c=>!force&&c.index?.date&&Date.now()-Date.parse(c.index.date)<86400000
    send(profiles)
    const recentlyChecked=c=>!force&&!keys&&stored.some(p=>profileKey(c)===profileKey(p)&&Date.now()-Date.parse(p.store?.checked||p.date)<86400000)
    const lacking=profiles.filter(c=>!hasIndex(c)&&!recentlyChecked(c)&&!c.store?.merchant&&(!citedCount(c)||keys))
    const check=[]
    for(const r of lacking)if(!check.some(x=>x.brand===r.brand))check.push(r)
    let checked=0,unreachable=0
    if(check.length){
      const cap=AbortSignal.any([signal,AbortSignal.timeout(6000)])
      await Promise.all(check.slice(0,3).map(async c=>{
        try{
          const row=await verify(c,cap)
          if(row.error||!row.card?.index)unreachable++
          else{profiles[profiles.indexOf(c)]=row.card;checked++}
        }catch{unreachable++}
      }))
      signal.throwIfAborted()
      sources.push({id:'papers',label:'文献索引',found:checked,failed:unreachable})
    }
    profiles.sort((a,b)=>weight(b)-weight(a)||a.brand.localeCompare(b.brand)||a.sku.localeCompare(b.sku))
    const incomplete=gathered.timedOut||sources.some(x=>x.failed>0)
    const receipt=await archive.save({query,mode:'antibody',cards:profiles,failed:incomplete})
    remember(profiles)
    if(!keys)keepBatch(query,profiles,sources)
    return {query,cards:profiles,target:canonical,accession:plan.acc,hgnc:plan.hgnc,geneRelease:plan.release,source:'vendors',sources,receipt,
      scoped:!!keys,expanded:expand,newCount:profiles.filter(c=>!stored.some(k=>profileKey(k)===profileKey(c))).length,
      loadMore:!keys&&profiles.length<cardLimit&&sources.some(x=>x.remaining>0),stamp:receipt.stamp,ms:Date.now()-start,failed:incomplete,requests:gathered.requests,
      reused:stored.length,more:combined.length>profiles.length||sources.some(s=>s.available>s.found),
      summary:{priced:profiles.filter(r=>priceRows(r).some(x=>x.price)).length,brands:new Set(profiles.map(c=>c.brand)).size,
        figures:profiles.flatMap(c=>c.images).filter(i=>i.vendor).length,links:profiles.reduce((n,c)=>n+citedCount(c),0)}}
  }
  return async function antibodies(input,signal=AbortSignal.timeout(40000)){
    signal.throwIfAborted()
    const start=Date.now(),query=publicTerm(input.query)
    if(input.op==='antibodyProgress'){
      const t=pending.get(input.run)
      if(!t||t.query!==query||!(t.revision>Number(input.after||0)))return {update:false}
      return {update:true,query,source:'partial',revision:t.revision,cards:t.cards}
    }
    const previous=await archive.profiles(query)
    signal.throwIfAborted()
    const saved=abSearch(previous.cards,query)
    if(input.op==='antibodyHistory'){
      const known=catalog?.localIdentity?.(lookupPlan(query,[...saved,...abSearch(cards,query)]))
      const canonical=known&&!known.only&&known.gene
      const other=canonical&&!previous.cards.length&&fold(canonical)!==fold(query)?await archive.profiles(canonical):null
      const matching=canonical?(other||previous).cards.filter(c=>c.gene===canonical):[]
      const snapshot=(matching.length?matching:saved.length?saved:previous.cards).slice(0,cardLimit).map(historyCard)
      const profiles=merge([...snapshot,...cards.filter(c=>snapshot.some(r=>profileKey(c)===profileKey(r)))])
      remember(profiles)
      return {query,cards:profiles,source:'history',receipt:{state:(other||previous).state,pending:(other||previous).pending},stamp:other?.stamp||previous.stamp,
        reused:profiles.length,related:!matching.length&&!saved.length&&!!profiles.length}
    }
    const local=abSearch(cards,query)
    const current=merge([...local,...saved])
    if(input.op==='antibodyPapers'){
      const card=recent.get(input.key)||current.find(c=>profileKey(c)===input.key)
      if(!card||fold(query)!==fold(card.sku))throw Object.assign(Error(missing),{userMessage:missing})
      const res=await verify(card,signal)
      signal.throwIfAborted()
      const receipt=await archive.save({query,mode:'antibody',cards:[historyCard(res.card)],failed:!!res.error})
      remember([res.card])
      return {...res,receipt}
    }
    let plan=catalog&&lookupPlan(query,current)
    if(!plan&&catalog?.identify){
      try{plan=await catalog.identify(query,signal)}catch{signal.throwIfAborted()}
    }
    if(plan){
      const notify=previews(input,query,signal)
      try{
        const enriched=await storefront({query,plan,previous,local,input,signal,start,notify})
        if(enriched)return enriched
      }finally{notify?.end()}
    }
    const term=abTerm(query)
    const exact=current.filter(c=>[c.sku,c.rrid,c.id,c.clone,c.brand+' '+c.sku].filter(Boolean).some(t=>fold(t)===fold(term)))
    const rrid=/^AB_[1-9]\d{2,9}$/i.test(term)
    const stored=saved.filter(r=>r.id||!r.gene&&r.rrid)
    const reuse=input.refresh!==true&&stored.length>0&&stored.every(r=>{
      const age=Date.now()-Date.parse(r.date)
      return age>=-60000&&age<86400000
    })
    const localCode=exact.length===1&&!exact[0].id&&!!exact[0].gene
    let extra=[],failure=false,check
    const source=localCode?'registry':reuse?'cached':rrid&&!exact[0]?.id?'resolver':'live'
    if(source==='resolver'){
      try{extra=await registry(term.toUpperCase(),signal)}catch{signal.throwIfAborted();failure=true}
    }
    if(source==='live'){
      try{extra=await atlas(exact[0]?.id||term,signal)}catch{signal.throwIfAborted();failure=true}
    }
    signal.throwIfAborted()
    const combined=merge([...current.map(historyCard),...extra])
    const direct=abSearch(combined,query)
    const profiles=(direct.length?direct:combined).sort(sort).slice(0,cardLimit)
    const first=profiles[0]
    if(first&&profiles.length===1&&(exact.length||fold(first.sku)===fold(term)||fold(first.id)===fold(term)||fold(first.rrid)===fold(term))){
      const fresh=first.index?.date&&Date.now()-Date.parse(first.index.date)<86400000
      if(!fresh||input.refresh===true){
        check=await verify(first,signal)
        if(check.card)profiles[0]=check.card
        if(check.error)failure=true
      }
    }
    signal.throwIfAborted()
    remember(profiles)
    const receipt=await archive.save({query,mode:'antibody',cards:profiles,failed:failure})
    return {query,cards:profiles,source,receipt,failed:failure,reused:saved.length,more:combined.length>profiles.length,
      related:!direct.length&&!!profiles.length,error:check?.error}
  }
}
export const compactAntibodies=r=>({antibodyReceipt:1,query:r.query,matched:r.cards.length,source:r.source,archive:r.receipt.state,
  ...(r.choices?{choices:r.choices}:{}),
  results:r.cards.slice(0,4).map(c=>({brand:c.brand,sku:c.sku,gene:c.gene,rrid:c.rrid,clone:c.clone,host:c.host,species:c.species,apps:applicationList(c),
    source:c.source,seller:c.seller,provider:c.providerRef,atlasRefs:c.count,vendorRefs:c.store?.reported,validation:c.images.slice(0,4).map(x=>[x.app,x.vendor?'原厂':x.grade]),cny:priceRows(c).filter(r=>r.price).slice(0,3).map(r=>[r.size,r.price,r.company,r.stock,r.lead,r.url]),papers:c.papers.slice(0,2).map(p=>[p.kind,p.year,p.app,p.url])})),
  notice:r.choices?'该名称对应多个靶点，请用户选定一个正式符号再查询。':'原厂图、按规格划分的人民币报价和文献在抗体专区查看。vendor 为厂家列出的产品引用。atlas 为图谱列出的引用，reviewed 为人工核对，nearby 仅为同段线索，candidate 为候选。请勿将检索命中量当成引用总数。'})
