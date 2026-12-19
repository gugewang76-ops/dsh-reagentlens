import {abTerm,abSKU,foldGene,normalizeProfile,mergeProfiles,profileKey,targetNames} from './antibodies.js'
import {approvedSku,publicStorePage,vendorPage,vendorFor,withQuotes,priceRows,vendors} from './ab-evidence.js'
import {ptgCandidates,parsePtg,ptgPrices,affinityCandidates,parseAffinity,abcCandidates,parseAbc,cstCandidates,parseCst,beyoCards,primaryName,matchesTarget,targetKey,enrichAtlas,identityField} from './ab-parsers.js'
import {publicTerm,goodText,bounded,fold,brandName,safeRow,packKey,offerId,supplierId,splitTerm} from './warehouse-data.js'
import {createPages,listing} from './warehouse-pages.js'
import {humanIdentity} from './ab-names.js'

const now=()=>new Date().toISOString()
const fresh=(date,duration=86400000)=>Number.isFinite(Date.parse(date))&&Date.now()-Date.parse(date)<duration&&Date.now()-Date.parse(date)>=-60000
const queryKey=q=>fold(publicTerm(q))
const symbol=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,37}$/.test(s)&&goodText(s)&&/[a-z]/i.test(s)
const uniprot=/^(?:[OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z]\d(?:[A-Z][A-Z0-9]{2}\d){1,2})$/i
const isAccession=s=>uniprot.test(s)||/^ENSG\d{11}$/i.test(s)
const exact=(a,b)=>fold(a)===fold(b)
const unique=(values,key=x=>x)=>[...new Map(values.map(v=>[key(v),v])).values()]
const qTargets=g=>targetNames(g).filter(t=>goodText(t)&&targetKey(t).length>=2)
const foldFlat=s=>targetKey(s).replaceAll(' ','')
export const productToken=s=>/^(?:(?:CAB|HPA)\d{6}|AB_\d+|sc-\d+|GTX\d+|ab\d{3,7}|\d{4,6}-\d{1,2}-[a-z]{2,3}|[ADBF]F\d{4,6}|A\d{4,6}(?:PM)?|AG\d{3,6}|#?\d{3,7})$/i.test(s)
export function lookupPlan(raw,current=[]){
  const term=abTerm(raw)
  let spec
  try{spec=splitTerm(term)}catch{}
  const direct=current.filter(c=>[c.id,c.rrid,c.sku,c.clone,abSKU(c)].some(s=>s&&exact(s,term))||
    spec?.brand&&exact(spec.brand,c.brand)&&exact(spec.term,c.sku))
  const identity=direct.length&&direct.every(c=>c.gene&&c.gene===direct[0].gene)&&!direct.some(c=>exact(c.gene,term))
  if(identity)return {gene:direct[0].gene,term:direct[0].gene,names:qTargets(direct[0].gene),only:direct}
  if(/^HGNC:[1-9]\d{0,6}$/i.test(term))return {term,gene:'',names:[]}
  if(spec?.brand&&productToken(spec.term))return null
  if(productToken(term)||/^RRID[: ]|^AB_/i.test(term))return null
  // CAB39 and CAB39L are approved gene symbols. Keep partial Atlas IDs
  // out of vendor searches unless the whole input is an approved symbol.
  if(/^(?:HPA|CAB)\d/i.test(term)&&humanIdentity(term)?.gene?.toUpperCase()!==term.toUpperCase())return null
  if(!goodText(term)||term.length<2||term.length>68||!/^[\p{L}0-9 _./()+-]+$/u.test(term))return null
  const gene=symbol(term)&&!isAccession(term)?term.toUpperCase():''
  return {gene,term,names:gene?qTargets(gene):[term]}
}
// Known public identifiers are resolved before contacting a data source.
// Keep the SKU-specific plan scoped to the exact item when one was selected.
export function localIdentity(plan){
  if(!plan||plan.resolved)return
  const match=humanIdentity(plan.term)
  if(!match)return
  if(match.choices)return plan.only?undefined:match
  if(plan.only&&match.gene!==plan.gene)return
  const {gene,acc,hgnc,release,synonyms}=match
  return {...plan,gene,acc,hgnc,release,names:unique([...qTargets(gene),...synonyms])}
}
export function mapIdentity(data,term){
  if(!Array.isArray(data?.results))return
  const choices=[]
  for(const v of data.results.slice(0,10)){
    if(!v||v.organism?.taxonId!=null&&v.organism.taxonId!==9606)continue
    const fields=v.genes?.[0],gene=fields?.geneName?.value,acc=v.primaryAccession
    if(!symbol(gene)||!uniprot.test(acc))continue
    const synonyms=(fields?.synonyms||[]).map(s=>s.value).filter(symbol)
    const recommended=v.proteinDescription?.recommendedName?.fullName?.value
    const other=(v.proteinDescription?.alternativeNames||[]).map(v=>v.fullName?.value).filter(n=>n&&n.length<=66&&goodText(n))
    const ids=(v.uniProtKBCrossReferences||[]).filter(r=>r.database==='Ensembl').flatMap(r=>(r.properties||[]).filter(t=>t.key==='GeneId').map(t=>t.value?.split('.')[0]))
    const topic=[gene,...synonyms,acc,...ids,recommended,...other].filter(Boolean)
    const rank=exact(gene,term)||exact(acc,term)||ids.some(t=>exact(t,term))?2:topic.some(t=>foldFlat(t)===foldFlat(term))?1:0
    if(rank)choices.push({gene,rank,acc,synonyms})
  }
  const rank=Math.max(...choices.map(x=>x.rank))
  const winners=unique(choices.filter(r=>r.rank===rank),x=>x.gene)
  return winners.length===1?winners[0]:undefined
}
const allowed=new Set(['www.ptgcn.com','www.affbiotech.com','affbiotech.cn','abclonal.com','abclonal.com.cn','www.cellsignal.cn','www.atlasantibodies.com','rest.uniprot.org','www2.beyotime.com','m.beyotime.com','www.beyotime.com','www.lifesbiology.com','mall.beyotime.com'])
export async function catalogPage(url,request,signal,{json=false,xml=false,body,ms=6300,max=1600000}={}){
  const parsed=new URL(url)
  if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.port||parsed.hash||!allowed.has(parsed.hostname)||url!==parsed.href||url.length>550)throw Error('not a catalog URL')
  if(body&&url!=='https://www.ptgcn.com/api/search')throw Error('invalid search route')
  const cap=AbortSignal.any([signal,AbortSignal.timeout(ms)])
  cap.throwIfAborted()
  const headers={'accept':json?'application/json':xml?'application/xml,text/xml':'text/html,application/xhtml+xml','user-agent':'ReagentWarehouse/0.5 (public product lookup)'}
  const atlasShort=parsed.hostname==='www.atlasantibodies.com'&&/^\/products\/HPA\d{6}$/.test(parsed.pathname)
  const affinitySearch=parsed.hostname==='www.affbiotech.com'&&parsed.pathname==='/search'
  const res=await request(url,{signal:cap,credentials:'omit',redirect:atlasShort||affinitySearch?'manual':'error',referrerPolicy:'no-referrer',headers:body?{...headers,'content-type':'application/json'}:headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})})
  if(affinitySearch&&[301,302,307,308].includes(res.status)){
    res.body?.cancel()?.catch(()=>{})
    const u=new URL(res.headers.get('location')||'',url)
    const code=u.pathname.match(/^\/goods-\d{1,8}-([a-z0-9]+)-/i)?.[1]
    const page=vendorPage('https://affbiotech.cn'+u.pathname,vendors.affinity.brand,code)
    if(!page||u.origin!==parsed.origin||u.username||u.password||u.search||u.hash)throw Error('not a single matching catalog entry')
    return {single:{sku:code,page}}
  }
  if(atlasShort&&[301,302,307,308].includes(res.status)){
    res.body?.cancel()?.catch(()=>{})
    const next=new URL(res.headers.get('location')||'',url).href
    const confirmed=vendorPage(next,'Atlas Antibodies',parsed.pathname.split('/').pop())
    if(!confirmed)throw Error('atlas product link changed')
    return confirmed
  }
  const mime=res.headers.get('content-type')||''
  if(res.status!==200||res.redirected||res.url&&res.url!==url||Number(res.headers.get('content-length'))>max||
    !(json?/^application\/(?:.*\+)?json\b/i:xml?/^(?:text|application)\/xml\b/i:/^(?:text\/html|application\/xhtml\+xml)\b/i).test(mime)){
    res.body?.cancel()?.catch(()=>{})
    throw Error('catalog page unavailable')
  }
  const decoder=new TextDecoder()
  let size=0,s=''
  for await(const chunk of res.body){
    cap.throwIfAborted()
    size+=chunk.byteLength
    if(size>max)throw Error('catalog page exceeded limit')
    s+=decoder.decode(chunk,{stream:true})
  }
  cap.throwIfAborted()
  s+=decoder.decode()
  if(!s||/输入验证码后|请完成安全验证|Access Denied|<title>\s*Just a moment/i.test(s.slice(0,2200)))throw Error('unavailable')
  return json?JSON.parse(s):s
}
async function pool(rows,n,fn,signal,emit){
  let i=0
  const found=[]
  await Promise.all(Array.from({length:Math.min(n,rows.length)},async()=>{
    while(!signal.aborted&&i<rows.length){
      const k=i++
      try{found[k]=await fn(rows[k]);if(found[k]&&emit&&!signal.aborted)emit([found[k]])}catch{}
    }
  }))
  return found.filter(Boolean)
}
function uniqueCards(list){
  return unique(list,profileKey)
}
export const historyCard=c=>c.store?{...c,store:{...c.store,status:c.store.offers.length?'historical':c.store.status}}:c
const productMatch=(a,b)=>exact(a.sku,b.sku)&&exact(a.brand,b.brand)&&(!a.gene||!b.gene||exact(a.gene,b.gene))
function browserSeed(v,query,old){
  if(!old||vendorFor(old.brand)!==v||!old.store||old.store.merchant||!vendorPage(old.store.page,old.brand,old.sku))return
  return {gene:query.gene,brand:old.brand,sku:old.sku,page:old.store.page,name:old.name,vendor:v,names:query.names}
}
const msSince=start=>Math.max(0,Date.now()-start)
const priceEndpoint=sku=>'https://www.ptgcn.com/api/product/pricebook?CatalogNo='+encodeURIComponent(sku)+'&currency=CNY&Category=Ab'
const allowedTerms=term=>/^[a-z0-9][a-z0-9_.-]{1,36}$/i.test(term)&&goodText(term)
const qSearch=(q,term)=>encodeURIComponent(term||q.gene)
const maxCatalog={ptg:4,affinity:4,abc:3,cst:3,atlas:3,beyo:4,market:5}
function receiptFor(id){return {id,label:vendors[id]?.brand||({life:'莱弗思',mall:'碧云商城',identity:'UniProt'})[id]||id,attempts:0,found:0,failed:0,cached:false}}
export function createCatalog({request=fetch,limits=maxCatalog}={}){
  let cstCache,abcCache
  async function resolve(plan,signal){
    signal?.throwIfAborted()
    const known=localIdentity(plan)
    if(known)return known
    if(!plan||plan.only)return plan
    const {term,gene}=plan
    if(gene&&gene!==term.toUpperCase())return plan
    if(!/^[a-zA-Z0-9_.() /-]{2,68}$/.test(term))return plan
    const filter=uniprot.test(term)?'accession:'+term.toUpperCase():/^ENSG\d{11}$/i.test(term)?'xref:ensembl-'+term.toUpperCase():gene?'gene_exact:"'+term+'"':'protein_name:"'+term+'"'
    const params=new URLSearchParams({query:'('+filter+') AND organism_id:9606 AND reviewed:true',format:'json',fields:'accession,gene_names,protein_name,organism_id'+(/^ENSG/.test(term)?',xref_ensembl':''),size:'10'})
    try{
      const data=await catalogPage('https://rest.uniprot.org/uniprotkb/search?'+params,request,signal,{json:true,ms:3200,max:320000})
      const key=mapIdentity(data,term)
      if(key){
        const names=unique([...qTargets(key.gene),...(isAccession(term)?[]:[term]),...key.synonyms.filter(s=>s.length>=4).slice(0,4)])
        return {...plan,gene:key.gene,names,acc:key.acc}
      }
    }catch{signal.throwIfAborted()}
    return plan
  }
  async function identify(raw,signal){
    const {term,brand}=splitTerm(raw)
    if(!productToken(term)||!approvedSku(term))return
    const code=term.toUpperCase()
    const id=/^\d{4,6}-\d{1,2}-[A-Z]{2,3}$/.test(code)?'ptg':/^A\d{4,6}(?:PM)?$/.test(code)?'abc':
      brand===vendors.affinity.brand&&/^[A-Z]F\d{4,6}$/.test(code)?'affinity':brand===vendors.cst.brand&&/^\d{3,7}$/.test(code)?'cst':''
    if(!id||brand&&brand!==vendors[id].brand)return
    const limit=AbortSignal.any([signal,AbortSignal.timeout(11800)])
    let requests=0
    const read=(url,opt)=>{requests++;return catalogPage(url,request,limit,opt)}
    let entry
    if(id==='ptg'){
      const body={keyWord:term,category:'',skip:1,sort:'relevance',filter:'',mode:null}
      const found=ptgCandidates(await read('https://www.ptgcn.com/api/search',{json:true,body}),{sku:term})
      entry=found.find(p=>exact(p.sku,code))
    }else if(id==='abc')entry={sku:code,page:'https://abclonal.com.cn/catalog/'+code}
    else if(id==='affinity'){
      const response=await read('https://www.affbiotech.com/search?q='+code)
      entry=response.single||affinityCandidates(response,{sku:code}).find(p=>exact(p.sku,code))
    }else if(id==='cst'){
      const raw=fresh(cstCache?.date,21600000)?cstCache.value:await read('https://www.cellsignal.cn/productsitemap.xml',{xml:true,max:8600000})
      const page=[...raw.matchAll(/<loc>(https:\/\/www\.cellsignal\.cn\/products\/primary-antibodies\/[a-z0-9-]{2,165}\/(\d{3,7}))<\/loc>/ig)].find(m=>m[2]===code)?.[1]
      if(page)entry={sku:code,page}
    }
    if(!entry||!exact(entry.sku,code)||!vendorPage(entry.page,vendors[id].brand,entry.sku))return
    const html=await read(entry.page,{max:2200000})
    const termID=identityField(html,id)
    if(!symbol(termID))return
    const byAcc=id==='affinity'||id==='cst'
    if(byAcc&&!uniprot.test(termID))return
    const local=localIdentity({term:termID})
    const resolved=local||(byAcc?await resolve({term:termID,gene:''},limit):{gene:abTerm(termID).toUpperCase()})
    const gene=resolved?.gene
    if(!symbol(gene))return
    const names=resolved.names||qTargets(gene)
    const item={...entry,gene,names,acc:resolved.acc,vendor:id,brand:vendors[id].brand}
    const product=id==='ptg'?parsePtg(html,item,await read(priceEndpoint(item.sku),{json:true,max:120000}).catch(()=>null)):
      id==='abc'?parseAbc(html,item):id==='affinity'?parseAffinity(html,item):parseCst(html,item)
    if(!product?.store||!exact(product.sku,term))return
    return {term:gene,gene,names,only:[product],acc:resolved.acc,hgnc:resolved.hgnc,release:resolved.release,resolved:product,requests:requests+Number(byAcc&&!local)}
  }
  async function search({plan,previous=[],refresh=false,atlasRows=[],signal,progress,expand=false,officialOnly=false}){
    const clock=Date.now(),sources=[],hits=[],channels=[]
    const stop=AbortSignal.any([signal,AbortSignal.timeout(19300)])
    const full=plan.names||qTargets(plan.gene)
    const gene=plan.gene,keys=plan.only
    if(!symbol(gene)||!full?.length)return {cards:[],sources:[],requests:0}
    const known=previous.filter(r=>r.gene===gene&&(!keys||keys.some(k=>productMatch(k,r))))
    const cached=known.filter(r=>r.store&&!r.store.merchant)
    const local=new Map(known.map(c=>[profileKey(c),c]))
    let requests=plan.requests||0
    const query={...plan,names:full}
    const page=async(meta,url,opt)=>{
      if(requests>=48)throw Error('catalog limit')
      requests++;meta.attempts++
      const ms={ptg:8600,abc:10000,affinity:9400,atlas:8200,cst:8200}[meta.id]||6300
      try{return await catalogPage(url,request,stop,{ms,...opt})}
      catch(e){meta.failed++;throw e}
    }
    const tasks=[]
    const add=(id,fn)=>{
      const meta=receiptFor(id)
      sources.push(meta)
      tasks.push(Promise.resolve().then(()=>fn(meta)).then(list=>{
        const records=uniqueCards((list||[]).filter(Boolean))
        meta.found=records.length
        hits.push(...records)
        if(records.length)progress?.(records)
      },()=>{if(!meta.failed)meta.failed++}))
    }
    const discover=async(meta)=>{
      const id=meta.id,enc=qSearch(query)
      if(id==='ptg'){
        const body={keyWord:gene,category:'',skip:1,sort:'relevance',filter:'',mode:null}
        return ptgCandidates(await page(meta,'https://www.ptgcn.com/api/search',{json:true,body}),query)
      }
      if(id==='affinity'){
        const response=await page(meta,'https://www.affbiotech.com/search?q='+enc)
        if(response.single)return [{...response.single,brand:vendors.affinity.brand,gene,vendor:'affinity'}]
        return affinityCandidates(response,query)
      }
      if(id==='abc'){
        // The product chooser is a common list. Reuse it only in this host
        // process and revalidate every matching product in the China catalog.
        if(!refresh&&fresh(abcCache?.date,3600000)){meta.cached=true;return abcCandidates(abcCache.value,query)}
        const text=await page(meta,'https://abclonal.com/search?keyword='+enc,{max:2300000})
        if(text.includes('"__NUXT_DATA__"'))abcCache={date:now(),value:text}
        return abcCandidates(text,query)
      }
      if(id==='cst'){
        if(!refresh&&fresh(cstCache?.date,21600000)){meta.cached=true;return cstCandidates(cstCache.value,query)}
        const text=await page(meta,'https://www.cellsignal.cn/productsitemap.xml',{xml:true,ms:9100,max:8600000})
        const value=(text.match(/<loc>https:\/\/www\.cellsignal\.cn\/products\/primary-antibodies\/[^<]{2,185}<\/loc>/ig)||[]).join('\n')
        if(!value)throw Error('empty product list')
        cstCache={date:now(),value}
        return cstCandidates(value,query)
      }
      return []
    }
    const oldList=id=>known.filter(c=>vendorFor(c.brand)===id)
    const canUse=row=>!refresh&&fresh(row.store?.checked)&&row.store?.status!=='unavailable'
    for(const id of ['ptg','affinity','abc','cst']){
      if(plan.resolved&&vendorFor(plan.resolved.brand)===id){
        add(id,meta=>{meta.attempts=plan.requests||1;return [plan.resolved]})
        continue
      }
      if(keys&&!oldList(id).length)continue
      add(id,async meta=>{
        const old=oldList(id)
        const ready=old.map(c=>browserSeed(id,query,c)).filter(Boolean)
        const cap=limits[id]||maxCatalog[id]
        const directory=old.map(r=>r.store?.directory).filter(d=>d&&fresh(d.stamp)).sort((a,b)=>b.stamp.localeCompare(a.stamp))[0]
        const partial=!keys&&(directory?directory.incomplete:ready.length<cap)
        const reuse=!expand&&!partial&&ready.length&&old.filter(r=>r.store&&!r.store.merchant).every(canUse)
        let rows=[]
        if(!reuse){
          const exactDirect=keys?old.flatMap(c=>{
            let link=vendorPage(c.seller,c.brand,c.sku)
            if(!link&&id==='abc'&&approvedSku(c.sku))link=vendorPage('https://abclonal.com.cn/catalog/'+c.sku,c.brand,c.sku)
            return link?[{brand:c.brand,sku:c.sku,page:link,name:c.name,gene,vendor:id}]:[]
          }):[]
          if(exactDirect.length)rows=exactDirect
          else try{rows=await discover(meta)}catch{if(!meta.failed)meta.failed++}
        }else meta.cached=true
        const poolRows=unique([...ready,...rows],x=>fold(x.sku)).filter(p=>!keys||keys.some(k=>productMatch(k,p)))
        const remaining=expand?poolRows.filter(p=>!ready.some(k=>productMatch(k,p))):poolRows
        const candidates=remaining.slice(0,expand?6:Math.max(cap,Math.min(ready.length,8)))
        meta.remaining=reuse&&directory&&!keys?directory.remaining:Math.max(0,remaining.length-candidates.length)
        meta.available=meta.remaining+candidates.length
        const output=await pool(candidates,2,async p=>{
          const prev=local.get(profileKey(p)),item={...p,names:full,acc:plan.acc}
          if(!vendorPage(p.page,p.brand,p.sku))return
          if(canUse(prev||{})&&!prev?.store?.merchant&&id==='cst')return historyCard(prev)
          const pt=id==='ptg'
          const price=pt?page(meta,priceEndpoint(p.sku),{json:true,max:120000}).catch(()=>null):null
          if(pt&&canUse(prev||{})&&!prev?.store?.merchant){
            const t=now(),prices=await price
            return withQuotes(prev,ptgPrices(prices,{...item,date:t}),t,prev,!prices)
          }
          let html
          try{html=await page(meta,p.page,{max:2200000})}
          catch{return prev&&historyCard(prev)}
          const c=pt?parsePtg(html,item,await price):id==='affinity'?parseAffinity(html,item):id==='abc'?parseAbc(html,item):parseCst(html,item)
          if(!c){meta.failed++;return prev&&historyCard(prev)}
          return withQuotes(c,c.store.offers,c.date,prev,c.store.status==='unavailable')
        },stop,progress)
        if(!keys){
          const stamp=reuse&&directory?directory.stamp:now()
          const incomplete=!!meta.failed||output.length<candidates.length
          if(incomplete&&!meta.failed)meta.failed++
          for(const c of output)if(c.store&&!c.store.merchant){
            c.store={...c.store,directory:{stamp,remaining:meta.remaining,incomplete}}
          }
        }
        return output
      })
    }
    // Process already verified HPA identifiers separately from commercial
    // results. An archived link must pass the same strict host/SKU check.
    if(!expand&&(!keys||oldList('atlas').length))add('atlas',async meta=>{
      const hp=await atlasRows
      const profiles=mergeProfiles([...known,...hp]).filter(c=>c.gene===gene&&c.brand==='Atlas Antibodies'&&(vendorPage(c.seller,c.brand,c.sku)||c.seller==='https://www.atlasantibodies.com/products/'+c.sku)&&(!keys||keys.some(k=>productMatch(k,c))))
      return pool(profiles.slice(0,limits.atlas||3),2,async c=>{
        if(canUse(c)){meta.cached=true;return c}
        const seller=vendorPage(c.seller,c.brand,c.sku)||vendorPage(await page(meta,c.seller),c.brand,c.sku)
        if(!seller)return
        const v=enrichAtlas(await page(meta,seller),{...c,seller})
        if(!v)meta.failed++
        return v
      },stop)
    })
    // Marketplace offers keep their own seller and source. A store listing
    // cannot supply an official picture, RRID or an original product citation.
    const spec={term:keys?.length===1?keys[0].sku:gene,antibodyMatch:r=>approvedSku(r.sku)&&primaryName(r.name)&&
      (keys?keys.some(k=>productMatch(k,r)):matchesTarget(r.name,query))}
    const getList=async(meta,url)=>{
      const html=await page(meta,url,{ms:meta.id==='beyo'?14000:8800,max:2450000})
      const result=listing(meta.id,html,spec,url)
      if(!result.ok)throw Error('listing mismatch')
      return result.rows.map(safeRow).filter(Boolean)
    }
    if(!expand&&(!keys||oldList('beyo').length))add('beyo',async meta=>{
      const link='https://www2.beyotime.com/goods.do?method=search&q='+qSearch(query,spec.term)
      let rows
      try{rows=await getList(meta,link)}
      catch{if(stop.aborted)throw Error('deadline');rows=await getList(meta,link.replace('www2.','www.'))}
      const c=beyoCards(rows,query).slice(0,limits.beyo||4)
      return c.map(r=>withQuotes(r,r.store.offers,now(),local.get(profileKey(r))))
    })
    const scan=(id,url)=>add(id,async meta=>{
      const list=await getList(meta,url)
      const ranked=unique(list,r=>fold(r.brand)+'|'+fold(r.sku)).sort((a,b)=>Number(!!b.price)-Number(!!a.price)||Number(!!a.locked)-Number(!!b.locked))
      const first=[]
      for(const r of ranked)if(!first.some(t=>t.brand===r.brand))first.push(r)
      const planned=unique([...first,...ranked],offerId).slice(0,id==='life'?4:3)
      const pages=createPages(async(u,o)=>{requests++;meta.attempts++;return request(u,o)})
      const verified=await pool(planned,2,async r=>{
        const item=await pages.item(r,stop)
        return item||r
      },stop)
      channels.push(...verified)
      meta.available=ranked.length
      return []
    })
    if(!expand&&!officialOnly)scan('life','https://www.lifesbiology.com/product.php?key='+qSearch(query,spec.term))
    if(!expand&&!officialOnly)scan('mall','https://mall.beyotime.com/portal.do?method=search_goods_list&keywords='+qSearch(query,spec.term))
    await Promise.allSettled(tasks)
    signal.throwIfAborted()
    const byQuery=hits.filter(c=>!keys||keys.some(r=>productMatch(c,r)))
    const market=[]
    for(const r of channels){
      const meta=sources.find(v=>v.id===r.provider)
      const found=byQuery.find(c=>productMatch(c,r))||market.find(c=>productMatch(c,r))
      const stamp=now()
      if(found){
        const next=withQuotes(found,unique([...priceRows(found),r],offerId),stamp,local.get(profileKey(found)))
        if(next.store.offers.some(o=>o.url===r.url)){
          Object.assign(found,next);meta.found++
        }
        continue
      }
      if(!publicStorePage(r.url)||!goodText(r.brand)||!approvedSku(r.sku)||!primaryName(r.name))continue
      if(market.length>=(limits.market||5))continue
      const c=normalizeProfile({brand:r.brand,sku:r.sku,gene,name:r.name,source:r.url,date:r.date,
        note:'国内商家列名，原厂图片及产品身份待核对。',store:{page:r.url,checked:r.date,status:'current',offers:[r]}})
      if(c?.store){
        const prev=local.get(profileKey(c))
        if(prev?.store&&!prev.store.merchant){
          const result=withQuotes(prev,[r],stamp,prev)
          market.push(result)
        }else market.push(withQuotes(c,[r],stamp,prev))
        meta.found++
      }
    }
    return {cards:mergeProfiles([...byQuery,...market]),sources,requests,ms:msSince(clock),timedOut:stop.aborted}
  }
  async function refreshOffers({spec,previous,archive,signal}){
    const targets=previous.filter(t=>['ptg','affinity','abc'].includes(t.provider)&&exact(t.sku,spec.term)&&
      (!spec.brand||exact(t.brand,spec.brand))&&vendorPage(t.url,t.brand,t.sku))
    if(!targets.length||!archive.profiles)return
    const saved=await archive.profiles(spec.query)
    const matches=saved.cards.filter(c=>c.store&&!c.store.merchant&&targets.some(t=>productMatch(c,t)&&c.store.page===t.url))
    const rows=[],sources=[]
    let requests=0
    for(const c of matches.slice(0,3)){
      signal.throwIfAborted()
      const basic={only:[c],term:c.gene,gene:c.gene,names:qTargets(c.gene)}
      const plan=localIdentity(basic)||basic
      const r=await search({plan,previous:[historyCard(c)],signal,officialOnly:true})
      sources.push(...r.sources)
      rows.push(...r.cards.filter(p=>productMatch(c,p)).flatMap(priceRows))
      requests+=r.requests
    }
    return {rows,sources,requests}
  }
  return {localIdentity,resolve,identify,search,refreshOffers}
}
