// Shared by the DSH host and the standalone product card.
function pause(ms,_,{signal}){
  return new Promise((resolve,reject)=>{
    signal.throwIfAborted()
    function abort(){clearTimeout(timer);reject(signal.reason)}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve()},ms)
    signal.addEventListener('abort',abort,{once:true})
  })
}
import {clean,manufacturerAliases,paperQuery,papers,restricted} from './core.js'
const safeId=s=>typeof s==='string'&&/^[1-9][0-9]{0,10}$/.test(s)
const validText=s=>typeof s==='string'&&s.trim().length
let nextStart=0
async function pace(signal){
  // No API key. Keep E-utilities calls under three requests per second,
  // including concurrent multi-product panels in this Host process.
  for(;;){
    signal.throwIfAborted()
    const remaining=nextStart-Date.now()
    if(remaining<=0){nextStart=Date.now()+385;return}
    await pause(remaining,undefined,{signal})
  }
}
const quoted=value=>'"'+clean(value).replace(/[\[\]\u0000-\u001f"\\]/g,' ').slice(0,125)+'"'
export function pmcTerm(q,p){
  if(!p)return paperQuery(q).replace(/[\[\]]/g,' ')
  const pair='('+quoted(p.sku)+'[METH] AND ('+manufacturerAliases(p.brand).map(v=>quoted(v)+'[METH]').join(' OR ')+'))'
  return p.rrid?'('+pair+' OR '+quoted(p.rrid)+')':pair
}
async function readApi(endpoint,params,signal,request,throttle){
  await throttle(signal)
  signal.throwIfAborted()
  const url='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'+endpoint+'.fcgi?'+new URLSearchParams({db:'pmc',retmode:'json',tool:'ReagentWarehouse',...params})
  const res=await request(url,{signal,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'})
  if(!res.ok||Number(res.headers.get('content-length'))>800000||!/application\/json/i.test(res.headers.get('content-type')||'')){
    await res.body?.cancel()
    throw Error('NCBI response unavailable')
  }
  const json=await res.json()
  if(json.error||json.esearchresult?.error||json.esearchresult?.errorlist)throw Error('NCBI search failed')
  return json
}
export async function pmcSearch(q,p,signal,request=fetch,throttle=pace){
  if(!clean(q)||restricted(q+' '+(p?.brand||'')))throw Error('Unsupported')
  let query=pmcTerm(q,p)
  const get=async term=>(await readApi('esearch',{term,retmax:'6',sort:'relevance'},signal,request,throttle)).esearchresult
  let data=await get(query)
  let expanded=false
  if(p&&data?.count==='0'&&!data.idlist?.length&&Array.isArray(data.idlist)){
    query=query.replaceAll('[METH]','')
    data=await get(query)
    expanded=true
  }
  if(!data||!/^\d+$/.test(data.count)||!Array.isArray(data.idlist)||!data.idlist.every(safeId)||data.idlist.length>6||Number(data.count)>0&&!data.idlist.length)throw Error('NCBI bad response')
  const ids=[...new Set(data.idlist)]
  const warning=!!(data.warninglist?.quotedphrasesnotfound?.length||data.warninglist?.phrasesignored?.length)
  if(warning&&+data.count>0)throw Error('NCBI changed terms')
  const header={query,source:'NCBI PMC',expanded,mode:expanded?'fulltext':p?'manufacturer+sku':'keywords',hitCount:+data.count,
    link:'https://pmc.ncbi.nlm.nih.gov/?term='+encodeURIComponent(query),
    primaryLink:'https://europepmc.org/search?query='+encodeURIComponent(paperQuery(q,p)),
    note:(expanded?'方法字段无结果，已扩大为全文候选。':'')+'Europe PMC 未及时返回。当前命中仅为 NCBI PMC 索引范围，不等同于产品引用。'+(warning?'部分短语未被该库收录。':'')}
  if(!ids.length)return {...header,results:[]}
  const meta=(await readApi('esummary',{id:ids.join(',')},signal,request,throttle)).result
  const seen=new Set()
  const results=ids.flatMap(id=>{
    const m=meta?.[id]
    if(!m||m.uid!==id||!validText(m.title)||!Array.isArray(m.articleids))return []
    const find=t=>m.articleids.find(a=>a.idtype===t)?.value
    const pmcid='PMC'+id
    if(find('pmcid')&&find('pmcid')!==pmcid)return []
    const doi=find('doi'),pmid=find('pmid')
    const key=validText(doi)?doi.toLowerCase():pmcid
    if(seen.has(key))return []
    seen.add(key)
    return [{pmcid,title:m.title.replace(/<[^>]*>/g,'').slice(0,450),year:String(m.pubdate||'').match(/\d{4}/)?.[0],journal:m.fulljournalname||m.source,
      url:'https://pmc.ncbi.nlm.nih.gov/articles/'+pmcid+'/',pmid:safeId(pmid)?pmid:undefined,doi:validText(doi)?doi.slice(0,150):undefined,
      // Having a PMCID is not proof of Open Access. Only attempt to read
      // through the NCBI BioC open-access service. Never mark OA on this basis.
      tryBioC:true}]
  })
  if(!results.length)throw Error('NCBI summaries unavailable')
  return {...header,results}
}
export async function quickSearch(q,p,signal,{primary=papers,backup=pmcSearch,delay=1300}={}){
  signal.throwIfAborted()
  const controller=new AbortController()
  const stop=AbortSignal.any([signal,controller.signal,AbortSignal.timeout(10900)])
  const begin=Date.now()
  let kick
  const early=new Promise(resolve=>{kick=resolve})
  try{
    const a=Promise.resolve().then(()=>primary(q,p,stop)).catch(e=>{kick();throw e})
    const b=(async()=>{
      await Promise.race([pause(delay,undefined,{signal:stop}),early])
      stop.throwIfAborted()
      const row=await backup(q,p,stop)
      // Give the broader index time to respond to an empty fallback.
      if(!row.hitCount&&Date.now()-begin<5300)await pause(Math.max(0,5300-(Date.now()-begin)),undefined,{signal:stop})
      return row
    })()
    const result=await Promise.any([a,b])
    signal.throwIfAborted()
    return result
  }catch(error){
    signal.throwIfAborted()
    throw error?.errors?.[0]||error
  }finally{controller.abort()}
}
