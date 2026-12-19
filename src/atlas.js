import { abTerm,atlasLink,atlasImage,displayTarget,normalizeProfile } from './antibodies.js'
import { publicTerm,privateOrRisk,bounded,publicLink,brandName } from './warehouse-data.js'
import { pageText } from './prices.js'

// HPA v26's public validation table has one column for each antibody, NOT the
// same order as the search API. Bind to explicit headers, including blank
// cells, and reject incomplete/ambiguous rows instead of shifting the columns.
const simple=s=>pageText(s||'').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&(?:beta|#946);/gi,'β').replace(/&(?:alpha|#945);/gi,'α').trim()
const attr=(tag,key)=>tag?.match(new RegExp('(?:^|\\s)'+key+'=["\\x27]([^"\\x27]*)["\\x27]','i'))?.[1]?.replaceAll('&amp;','&')||''
const makeAbsolute=s=>/^\/\/images\.proteinatlas\.org\//.test(s)?'https:'+s:/^\/images_wb/.test(s)?'https://www.proteinatlas.org'+s:s
const providerName=x=>{
  if(/^Atlas Antibodies\b/.test(x))return 'Atlas Antibodies'
  if(/^Cell Signaling Technology/.test(x))return 'Cell Signaling Technology'
  if(/^Abcam \(/.test(x))return 'Abcam'
  if(/^Thermo Fisher Scientific/.test(x))return 'Thermo Fisher'
  if(/^Agilent \(/.test(x))return 'Agilent'
  if(/^Merck \(/.test(x))return 'Merck'
  return brandName(x.split(' (formerly')[0])
}
function figures(summary,column,id){
  const apps=[],images=[]
  const hrefs=[...column.matchAll(/<a\b[^>]*class=["']colorbox["'][^>]*>/gi)].map(x=>x[0])
  for(const m of summary.matchAll(/<a\b[^>]*href=["']#(ICC|IHC|WB)["'][^>]*>([\s\S]{0,2300}?)<\/a>/gi)){
    const app=m[1].toUpperCase()
    const tags=[...m[2].matchAll(/<img\b[^>]*>/gi)].map(x=>x[0])
    const state=tags.find(t=>/images_static\//.test(t))
    const grade=attr(state,'title').split(/\s*[-(]/)[0]
    const thumb=tags.map(t=>atlasImage(makeAbsolute(attr(t,'src')),id,app)).find(Boolean)
    if(!thumb)continue
    if(apps.includes(app))continue
    apps.push(app)
    const target=hrefs.find(t=>makeAbsolute(attr(t,'href'))===thumb.replace('_medium.','.'))
    const url=target?makeAbsolute(attr(target,'href')):thumb
    const caption=attr(target,'text').replace(/^(Immunohistochemical|Immunofluorescent) staining of (?:human )?(?:cell line )?/i,'').split(/\s+(?:shows|demonstrates|reveals|displays|with|using)\b/i)[0]
    images.push({thumb,url,app,grade,label:caption.length<78?caption:''})
  }
  return {apps,images}
}
function cited(cells){
  const records=[]
  for(const text of cells){
    const link=text.match(/<a\b[^>]*href=["']https?:\/\/(?:www\.)?ncbi\.nlm\.nih\.gov\/pubmed\/([1-9]\d{3,9})["'][^>]*>([\s\S]{1,700}?)<\/a>/i)
    if(!link)continue
    const parts=text.slice(text.indexOf(link[0])+link[0].length).split(/<br\s*\/?>/i).map(simple).filter(Boolean)
    const j=parts.find(p=>/\b(?:19|20)\d\d\b/.test(p))
    records.push({kind:'atlas',pmid:link[1],title:simple(link[2]),app:parts.find(p=>/^Application:/i.test(p))?.slice(12).trim(),journal:j?.split(/\s+(?:19|20)\d\d/)[0],year:j?.match(/\b(?:19|20)\d\d\b/)?.[0]})
  }
  return records
}
export function parseAtlas(html,{gene,ens,ids},date=new Date().toISOString()){
  if(typeof html!=='string'||!Array.isArray(ids)||!/^[A-Za-z0-9_.-]{1,38}$/.test(gene)||!/^ENSG\d{11}$/.test(ens)||privateOrRisk(gene))return []
  const start=html.search(/<th\b[^>]*>\s*Antibody (?:HPA|CAB)\d{6}\s*<\/th>/i)
  if(start===-1)return []
  const h=html.slice(start).split(/(?:id=["']antigen_information|>\s*ANTIGEN INFORMATION\s*<)/i)[0].replace(/<!--[\s\S]*?-->/g,' ')
  const headers=[...h.split(/<\/thead>/i)[0].matchAll(/<th\b[^>]*>\s*Antibody ((?:HPA|CAB)\d{6})\s*<\/th>/ig)].map(m=>m[1])
  if(!headers.length||headers.length>40||new Set(headers).size!==headers.length)return []
  const table=[],pubs=[]
  let pub=false
  for(const m of h.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr\s*>/ig)){
    const row=m[2]
    if(/id=["']relevant_publications["']/i.test(m[1]+' '+row)){pub=true;continue}
    const cells=[...row.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/ig)]
    if(cells.length!==headers.length||cells.some(c=>/colspan|rowspan/.test(c[1])))continue
    if(pub){if(/\/pubmed\/\d+/.test(row))pubs.push(cells.map(x=>x[2]));continue}
    table.push({label:simple(row.split(/<td\b/i)[0]),values:cells.map(x=>x[2])})
  }
  const field=(label,i)=>table.find(r=>r.label===label||r.label.startsWith(label+' '))?.values[i]||''
  return headers.flatMap((id,i)=>{
    if(!ids.includes(id))return []
    const sku=simple(field('Product name',i))
    const providers=field('Provider',i)
    const brand=providerName(simple(providers))
    if(!sku||!brand||/^(?:Not known|unknown|n\/a|[–-])$/i.test(sku)||/^(?:Not known|unknown|n\/a)$/i.test(brand))return []
    const source=atlasLink(gene,ens)
    const hrefs=[...providers.matchAll(/<a\b[^>]*>/ig)].map(m=>publicLink(attr(m[0],'href'))).filter(Boolean)
    const seller=hrefs.find(u=>u.toLowerCase().includes(sku.toLowerCase())&&/^(?:www\.)?(?:atlasantibodies\.com|sigmaaldrich\.com|scbt\.com|thermofisher\.com|agilent\.com|bio-rad-antibodies\.com|abcam\.com)$/.test(new URL(u).hostname))
    const summary=field('Validation summary',i)
    const {apps,images}=figures(summary,table.map(r=>r.values[i]).join('\n'),id)
    const papers=cited(pubs.map(r=>r[i]))
    const listed=simple(field('References',i)).replaceAll(',','')
    const count=/^\d+$/.test(listed)?Number(listed):null
    const rrid=field('Proper citation',i).match(/\bAB_\d{3,10}\b/i)?.[0]
    const record=normalizeProfile({id,ens,brand,sku,gene,date,rrid,host:simple(field('Host species',i)),clonality:simple(field('Clonality',i)),apps,
      species:apps.length?['Human']:[],name:displayTarget(gene)+' 抗体',images,papers,count,source,seller,
      note:'仅列 HPA 中的人体样本或人源细胞验证。其他物种、在售状态和批次须另核。'})
    return record?[record]:[]
  })
}
export function hpaResults(raw,input){
  const term=abTerm(input).toUpperCase()
  if(!Array.isArray(raw))return []
  const options=raw.slice(0,300).flatMap(r=>{
    const gene=bounded(r?.Gene,38),ens=r?.Ensembl,ids=(Array.isArray(r?.Antibody)?r.Antibody:[]).filter(s=>typeof s==='string'&&/^(CAB|HPA)\d{6}$/.test(s))
    if(!/^[A-Za-z0-9_.-]{1,38}$/.test(gene)||privateOrRisk(gene)||!/^ENSG\d{11}$/.test(ens)||!ids.length)return []
    return [{gene,ens,ids,exact:gene.toUpperCase()===term||ids.includes(term)||ens===term}]
  })
  const exact=options.filter(o=>o.exact||o.gene.toUpperCase().replace(/[-_ ]/g,'')===term.replace(/[-_ ]/g,''))
  if(exact.length)return exact.slice(0,2)
  // Do not silently turn a substring hit into a different target.
  const matches=options.filter(o=>raw.some(r=>r.Ensembl===o.ens&&Array.isArray(r['Gene synonym'])&&r['Gene synonym'].some(k=>typeof k==='string'&&k.toUpperCase()===term)))
  return matches.length===1?matches:[]
}
async function atlasPage(url,type,signal,request){
  const res=await request(url,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{accept:type==='json'?'application/json':'text/html'}})
  const limit=type==='json'?680000:2100000
  if(res.status!==200||res.redirected||res.url&&res.url!==new URL(url).href||Number(res.headers.get('content-length'))>limit){
    res.body?.cancel()?.catch(()=>{});throw Error('invalid atlas response')
  }
  const decoder=new TextDecoder('utf-8')
  let bytes=0,text=''
  for await(const b of res.body){
    bytes+=b.byteLength
    if(bytes>limit)throw Error('atlas response too large')
    text+=decoder.decode(b,{stream:true})
  }
  text+=decoder.decode()
  return type==='json'?JSON.parse(text):text
}
export async function fetchAtlas(input,signal,request=fetch){
  const term=abTerm(publicTerm(input))
  if(term.length>70||!/^[-a-zA-Z0-9 ._/αβ]+$/u.test(term)||term.length<2)return []
  const limit=AbortSignal.any([AbortSignal.timeout(14000),signal])
  const data=await atlasPage('https://www.proteinatlas.org/api/search_download.php?search='+encodeURIComponent(term)+'&format=json&columns=g,gs,eg,ab&compress=no','json',limit,request)
  const wanted=hpaResults(data,term)
  const results=await Promise.allSettled(wanted.map(async item=>{
    const html=await atlasPage(atlasLink(item.gene,item.ens),'html',limit,request)
    return parseAtlas(html,item)
  }))
  signal.throwIfAborted()
  if(results.length&&results.every(x=>x.status==='rejected'))throw Error('atlas connection')
  return results.flatMap(x=>x.status==='fulfilled'?x.value:[]).filter(x=>!/^(HPA|CAB)\d{6}$/i.test(term)||x.id===term.toUpperCase()||x.sku===term.toUpperCase()).slice(0,12)
}

// The registry's resolver permits one public identifier per lookup. Retain
// only the CC0 identifier, supplier and catalog number. The supplier's other
// metadata is neither copied into the archive nor used to infer a target.
export function readRRID(data,rrid,date=new Date().toISOString()){
  if(!/^AB_[1-9]\d{2,9}$/.test(rrid)||!Array.isArray(data?.hits?.hits)||data.hits.hits.length>8)return []
  const found=[]
  for(const item of data.hits.hits){
    const r=item?._source
    if(r?.rrid?.curie!=='RRID:'+rrid||!r.item?.types?.some(t=>t.name==='antibody')||r.recordValid===false)continue
    if(privateOrRisk([r.item.name,r.item.description,JSON.stringify(r.antibodies||'')].join(' ')))return []
    const citation=r.rrid.properCitation
    if(!Array.isArray(r.vendors)||r.vendors.length!==1||typeof citation!=='string'||!citation.includes('RRID:'+rrid))continue
    const v=r.vendors[0],sku=bounded(v?.catalogNumber,66),vendor=bounded(v?.name,73)
    if(!/^[a-z0-9][a-z0-9._+-]{1,63}$/i.test(sku)||!vendor||vendor.length>72||!citation.includes(vendor+' Cat# '+sku+','))continue
    const brand=brandName(vendor)
    try{publicTerm(brand+' '+sku)}catch{continue}
    const source='https://www.antibodyregistry.org/'+rrid
    const card=normalizeProfile({brand,sku,rrid,gene:'',source,date,name:brand+' · '+sku,
      note:'Antibody Registry 登记记录。仅确认登记的品牌、货号和 RRID。靶点、适用范围及在售情况请查看原始记录。'})
    if(card)found.push(card)
  }
  return new Set(found.map(c=>c.brand+' '+c.sku)).size===1?found.slice(0,1):[]
}
export async function fetchRegistry(rrid,signal,request=fetch){
  if(!/^AB_[1-9]\d{2,9}$/.test(rrid))return []
  const limit=AbortSignal.any([signal,AbortSignal.timeout(7000)])
  const url='https://scicrunch.org/resolver/RRID:'+rrid+'.json'
  const raw=await atlasPage(url,'json',limit,request)
  return readRRID(raw,rrid)
}
