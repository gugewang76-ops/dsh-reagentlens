// Public product cards. Never fetch links from arbitrary search results.
// A target match discovers a page. Only a product identity check may bind
// an image, a publication or an offer to an antibody.
import {rawText,visible} from './warehouse-pages.js'
import {fold,bounded,goodText,packKey,moneyOK,privateOrRisk} from './warehouse-data.js'
import {normalizeProfile,targetNames,foldGene,applicationMatches,appLabels,speciesLabels,safePaper} from './antibodies.js'
import {vendorPage,vendorImage,approvedSku,makeOffer,withQuotes,vendors} from './ab-evidence.js'

const clean=s=>rawText(String(s||'')).replace(/&(?:nbsp|#160);/gi,' ').replace(/&(?:alpha|#945);/gi,'α').replace(/&(?:beta|#946);/gi,'β').replace(/&(?:gamma|#947);/gi,'γ').replace(/\s+/g,' ').trim()
const between=(s,tag)=>clean(s.match(new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]{1,1600}?)</'+tag+'>','i'))?.[1])
const attr=(s,key)=>(s?.match(new RegExp('(?:^|\\s)'+key+'=["\\x27]([^"\\x27]{1,380})["\\x27]','i'))?.[1]||'').replaceAll('&amp;','&')
const uniq=a=>[...new Set(a.filter(Boolean))]
const noMore=s=>!s||s.length>185||!goodText(s)||/(?:\b(?:plasmid|antigen|knockout lysate|matched (?:antibody )?pair|antibody (?:pair|duet|sampler|panel|set)|peptide|isotype control|kit|secondary|infected|viral|bacterial|inhibitor)\b|检测试剂盒|质粒|多肽|二抗|对照品|抗原$|抗体对|试剂盒)/i.test(s)
export const primaryName=s=>!noMore(s)&&/(?:\b(?:antibod(?:y|ies)|[prm]ab)\b|抗体|单抗|多抗)/i.test(s)
export const targetKey=s=>foldGene(s).replaceAll('γ','gamma').replace(/[^a-z0-9\p{L}]/gu,'')
const escaped=s=>s.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&')
export function matchesTarget(name,query){
  if(!goodText(name))return false
  const terms=query.names||targetNames(query.gene)
  const text=fold(name).replaceAll('β','beta').replaceAll('α','alpha').replaceAll('γ','gamma')
  for(const term of terms){
    const key=targetKey(term)
    if(key.length<2||key.length>60||!goodText(term))continue
    const rx=key.split('').map(escaped).join('[- _]?')
    if(new RegExp('(?:^|[^a-z0-9])'+rx+'(?![a-z0-9])','u').test(text))return true
  }
  return false
}
const fmtApp=text=>{
  const str=String(text||'').toUpperCase()
  if(/(?:\bWB\b|WESTERN BLOT|IMMUNOBLOT)/.test(str))return 'WB'
  if(/(?:\bIHC\b|IMMUNOHISTOCHEM)/.test(str))return 'IHC'
  if(/(?:\bICC\b|\bIF\b|IMMUNOCYTOCHEM|IMMUNOFLUORESC)/.test(str))return 'ICC'
  if(/(?:\bFC(?:M)?\b|\bFACS\b|FLOW CYTOMET)/.test(str))return 'FC'
  if(/\bCHIP\b/.test(str))return 'ChIP'
  if(/\bCO-?IP\b/.test(str))return 'CoIP'
  if(/(?:\bIP\b|IMMUNOPRECIPITATION)/.test(str))return 'IP'
  if(/\bELISA\b/.test(str))return 'ELISA'
}
const apps=s=>uniq(String(s||'').split(/[\s,、/;|]+/).map(fmtApp))
const species=s=>Object.keys(speciesLabels).filter(k=>k!=='Other'&&new RegExp('\\b'+k+'\\b','i').test(s||''))
const cloneType=s=>/\b(?:polyclonal|pAb)\b|多抗/i.test(s)?'pAb':/\b(?:recombinant|rAb)\b|重组/i.test(s)?'rAb':/monoclonal|\bmAb\b|单抗/i.test(s)?'mAb':''
const rows=h=>[...h.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/ig)].map(r=>[...r[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/ig)].map(c=>clean(c[1])))
const field=(a,k)=>a.find(v=>v[0]&&k.test(v[0]))?.[1]||''
const url2=s=>s?.startsWith('//')?'https:'+s:s
const cited=n=>typeof n==='string'&&/^\d{1,7}$/.test(n.replaceAll(',',''))?Number(n.replaceAll(',','')):null
const firstDate=()=>new Date().toISOString()
function entry(vendor,sku,page,name,query){
  const brand=vendors[vendor].brand
  if(!vendorPage(page,brand,sku)||!primaryName(name))return
  if(query.sku?fold(query.sku)!==fold(sku):!matchesTarget(name,query))return
  return {brand,sku,page,name:bounded(name,114),gene:query.gene,vendor}
}
function bySku(list){
  const seen=new Set()
  return list.filter(r=>r&&!seen.has(fold(r.sku))&&seen.add(fold(r.sku)))
}
function figures(info,items){
  const seen=new Set(),out=[]
  for(const i of items){
    const app=i.app,url=vendorImage(i.url,info.brand,info.sku)
    if(!url||seen.has(url)||!Object.hasOwn(appLabels,app)&&!(app===''&&info.vendor==='cst'))continue
    seen.add(url)
    out.push({url,thumb:url,app,label:(app?'原厂验证图 · ':'原厂图 · 应用待核 · ')+info.sku,grade:'',vendor:true})
  }
  const used=new Set()
  const distinct=out.filter(i=>!used.has(i.app)&&used.add(i.app))
  return [...distinct,...out.filter(i=>!distinct.includes(i))].slice(0,6)
}
function card(info,data,offers=[],failed=false){
  const {gene,brand,sku,page,date,name}=info
  if(!vendorPage(page,brand,sku)||!gene||!goodText(gene)||!primaryName(name))return
  const images=figures(info,data.images||[])
  const {reported,...rest}=data
  const record=normalizeProfile({gene,brand,sku,name,...rest,date,images,apps:uniq([...(data.apps||[]),...images.map(x=>x.app).filter(Boolean)]),
    source:page,seller:page,note:'原厂产品页列出的应用与反应物种需分别核对。',store:{page,reported,checked:date,attempted:date}})
  return record&&withQuotes(record,offers,date,undefined,failed)
}
// Used only for an exact catalog-number request. A search result title is
// never used as the gene. The page must still pass the normal product parser.
export function identityField(html,vendor){
  const table=rows(html.slice(0,2200000))
  if(vendor==='ptg')return field(table,/^基因名称$/)
  if(vendor==='abc')return field(table,/^靶点$/)
  if(vendor==='affinity')return field(table,/^蛋白ID[:：]$/)
  if(vendor==='cst')return clean(html).match(/UniProt ID:\s*([A-Z0-9]{6,10})\b/i)?.[1]||''
  return ''
}
export function ptgCandidates(json,query){
  if(json?.code!==200||!Array.isArray(json.data?.resultDtos))return []
  return bySku(json.data.resultDtos.slice(0,75).map(d=>{
    if(!d||d.isSellable===false||!approvedSku(d.parentCat)||!/^\/products\//.test(d.permalink)||!/(?:monoclonal|recombinant|polyclonal) antibody/i.test(d.productType))return
    return entry('ptg',d.parentCat,'https://www.ptgcn.com'+d.permalink,clean(d.groupName),query)
  }))
}
export function ptgPrices(input,info){
  const data=input?.data
  if(input?.code!==200||!Array.isArray(data?.priceBookDtos)||data.catalogNo&&fold(data.catalogNo)!==fold(info.sku)||data.currency&&data.currency!=='CNY'||/discontinued|retired|stopped/i.test(data.status))return []
  const out=[]
  for(const p of data.priceBookDtos.slice(0,14)){
    if(!p||p.inquiry!==false||p.currency&&p.currency!=='CNY'||!moneyOK(p.amount)||!p.size||!p.displaySize||packKey(p.size)!==packKey(p.displaySize))continue
    if(fold(p.sku)!==fold(info.sku+'-'+p.size)||!approvedSku(p.sku))continue
    const d=bounded(p.delivery||data.delivery,30)
    const lead=/天|周|月|工作日/.test(d)
    const row=makeOffer(info,p.displaySize,p.amount,lead?'':d,lead?d:'','原厂人民币标价')
    if(row)out.push(row)
  }
  return out
}
export function parsePtg(html,product,prices,date=firstDate()){
  const htmlMain=html.slice(0,2350000).replace(/<!--[\s\S]*?-->/g,'')
  const name=between(htmlMain,'h1')
  if(!primaryName(name))return
  const s=clean(htmlMain.slice(htmlMain.search(/<h1\b/i),htmlMain.search(/<h1\b/i)+19000))
  const id=s.match(/Cat\s*No\.\s*([\w.-]+)/i)?.[1]
  if(!id||fold(id)!==fold(product.sku)||!matchesTarget(name,{gene:product.gene,names:product.names})||/已停止销售|已下架|discontinued product/i.test(s))return
  const info={...product,date,name}
  const tab=rows(htmlMain)
  // A familiar alias in the title cannot overrule an explicit conflicting
  // human protein accession in the manufacturer's own product table.
  const acc=field(tab,/^uni[ -]?prot(?: id)?$/i)
  if(product.acc&&/^[A-Z0-9]{6}(?:[A-Z0-9]{4})?$/.test(acc)&&acc!==product.acc)return
  const [host,isotype]=field(tab,/^宿主\/亚型/).split(/\s*\/\s*/)
  const images=[]
  for(const match of htmlMain.matchAll(/<img\b[^>]{0,2400}>/gi)){
    const src=attr(match[0],'data-src')||attr(match[0],'src')
    const url=vendorImage(src,info.brand,id)
    if(!url)continue
    const tail=url.slice(url.toLowerCase().lastIndexOf('-'+id.toLowerCase()+'-')+id.length+2)
    images.push({url,app:fmtApp(tail.replaceAll('_',' '))||fmtApp(attr(match[0],'alt'))})
  }
  const papers=[]
  const section=htmlMain.match(/<tbody[^>]*id=["']publications-ajax["'][^>]*>([\s\S]*?)<\/tbody>/i)?.[1]||''
  for(const r of section.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/ig)){
    const pmid=r[1].match(/(?:www\.ncbi\.nlm\.nih\.gov\/pubmed|pubmed\.ncbi\.nlm\.nih\.gov)\/([1-9]\d{3,9})[?/"']/i)?.[1]
    const cells=rows(r[0])[0]
    const paper=safePaper({kind:'vendor',pmid,title:between(r[1],'h4'),journal:between(r[1],'strong'),app:cells?.length===3?apps(cells[1]).join(', '):''})
    if(paper)papers.push(paper)
  }
  const offers=ptgPrices(prices,info)
  return card(info,{host,isotype,clonality:cloneType(name),clone:s.match(/Clone\s*No\.\s*([\w.-]{1,30})/i)?.[1],
    rrid:field(tab,/^RRID$/),apps:apps(field(tab,/^经测试应用/).split('Application')[0]||s.match(/Antibody for (.{1,99}?) Cat No/i)?.[1]),
    species:species(field(tab,/^经测试反应性/)),reported:cited(s.match(/引用文献\s*\(([\d,]+)\)/)?.[1]),images,papers},offers,!prices)
}
export function affinityCandidates(html,query){
  const out=[]
  for(const m of html.matchAll(/<a\b[^>]{0,510}href=["'](\/goods-\d{1,8}-([A-Za-z0-9]+)-[^"'?]{1,170}\.html)["'][^>]{0,380}>\s*<b>([\s\S]{1,220}?)<\/b>\s*<\/a>/ig)){
    const name=clean(m[3])
    const p=entry('affinity',m[2],'https://affbiotech.cn'+m[1],name,query)
    if(p)out.push(p)
  }
  return bySku(out.sort((a,b)=>Number(/phospho|acetyl|methyl/i.test(a.name))-Number(/phospho|acetyl|methyl/i.test(b.name))||
    Number(!/Antibody$/i.test(a.name))-Number(!/Antibody$/i.test(b.name))))
}
export function parseAffinity(html,product,date=firstDate()){
  const main=html.slice(0,1650000).replace(/<!--[\s\S]*?-->/g,'')
  const title=between(main,'h1'),m=title.match(/^(.+?)\s*-\s*#([a-z0-9]+)$/i)
  if(!m||fold(m[2])!==fold(product.sku)||!matchesTarget(m[1],{gene:product.gene,names:product.names}))return
  const info={...product,date,name:m[1]}
  const t=rows(main)
  if(fold(field(t,/^货号[:：]$/))!==fold(product.sku))return
  const desc=field(t,/^描述[:：]/),imageMap=new Map(),images=[],offers=[],papers=[]
  if(noMore(desc)||/已下架|不再供应|停止销售/.test(title))return
  for(const i of main.matchAll(/<li\b[^>]*data-app="(\d+)"[^>]*>([\s\S]{1,260}?)<\/li>/ig)){
    const a=fmtApp(clean(i[2]));if(a)imageMap.set(i[1],a)
  }
  for(const i of main.matchAll(/<div\b[^>]*class="sli-a-img item[^"]*"[^>]*data-app="(\d+)"[^>]*>([\s\S]{1,1200}?)<img\b([^>]{1,2200})>/ig)){
    if(!imageMap.has(i[1]))continue
    const raw=attr(i[3],'data-original')||attr(i[3],'data-src')
    images.push({app:imageMap.get(i[1]),url:url2(raw)})
  }
  const sec=main.split(/id="acc_citation"/i)[1]?.split(/id="acc_[\w-]+"/i)[0]||''
  for(const item of sec.matchAll(/<div class="cite-content">([\s\S]{1,2000}?)<\/div>/gi)){
    const c=item[1]
    const b=between(c,'b'),journalYear=between(c,'em').match(/^(.*?),?\s+((?:19|20)\d\d)\s*$/)
    const pmid=c.match(/(?:www\.ncbi\.nlm\.nih\.gov\/pubmed|pubmed\.ncbi\.nlm\.nih\.gov)\/([1-9]\d{3,9})[?/"']/i)?.[1]
    if(!pmid||!b||!c.includes('PubMed: '+pmid))continue
    const p=safePaper({title:b,journal:journalYear?.[1],year:journalYear?.[2],pmid,kind:'vendor'})
    if(p)papers.push(p)
  }
  for(const item of main.matchAll(/<tr\s+class=["']price-tr[^"']*["'][^>]*>([\s\S]{1,1500}?)<\/tr>/ig)){
    const row=rows(visible(item[0]))[0]
    if(!row||row.length!==3||/未登录|会员|限时|需询|登录后|折后|起售/.test(row.join(' ')))continue
    const price=row[1].match(/^RMB\s*[¥￥]\s*([1-9]\d{0,6}(?:\.\d{1,2})?)$/)
    const lead=/天|工作日|周|月/.test(row[2])
    if(price)offers.push(makeOffer(info,row[0],Number(price[1]),lead?'':row[2],lead?row[2]:'','原厂网页标价'))
  }
  return card(info,{clonality:cloneType(info.name+' '+desc),host:species(desc)[0],rrid:field(t,/^RRID[:：]/),
    apps:apps(field(t,/^应用[:：]/)),species:species(field(t,/^反应[:：]/)),images,papers:papers.slice(0,10),
    reported:cited(main.match(/>文献引用\s*\(([\d,]+)\)/)?.[1])},offers.filter(Boolean))
}

// ABclonal's public product chooser contains an array of compact linked
// values. Only use explicit product entries. No evaluation of inline scripts.
export function abcCandidates(html,query){
  const part=html.match(/<script\b(?=[^>]*type="application\/json")(?=[^>]*id="__NUXT_DATA__")[^>]*>([\s\S]*?)<\/script>/i)?.[1]
  if(!part||part.length>2500000)return []
  let data
  try{data=JSON.parse(part)}catch{return []}
  if(!Array.isArray(data))return []
  const value=i=>Number.isSafeInteger(i)&&i>=0&&typeof data[i]==='string'?data[i]:''
  const out=[]
  for(const row of data.slice(0,16000)){
    if(!row||typeof row!=='object'||!Number.isInteger(row.Catalog))continue
    const sku=value(row.Catalog),name=value(row.ProductName),target=value(row.Target),path=value(row.LinkUrl)
    if(!approvedSku(sku)||!/^\/catalog-antibodies\/[^/?]+\/[a-z0-9-]+$/i.test(path)||!path.endsWith('/'+sku)||!matchesTarget(target,query))continue
    const p=entry('abc',sku,'https://abclonal.com.cn/catalog/'+sku,name,query)
    if(p)out.push(p)
  }
  return bySku(out)
}
export function parseAbc(html,product,date=firstDate()){
  for(const match of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/ig)){
    let obj
    try{obj=JSON.parse(match[1])}catch{continue}
    if(obj?.['@type']!=='Product'||obj.sku!==product.sku||obj.brand?.name!=='ABclonal'||obj.category!=='抗体'||!Array.isArray(obj.additionalProperty)||obj.url!==product.page)continue
    const prop=k=>bounded(obj.additionalProperty.find(o=>o?.name===k)?.value,110)
    if(!matchesTarget(prop('靶点'),{gene:product.gene,names:product.names})||!primaryName(obj.name))continue
    const info={...product,date,name:obj.name}
    const list=obj.offers
    const offers=[]
    for(const r of Array.isArray(list?.offers)?list.offers.slice(0,8):list?[list]:[]){
      if(r?.['@type']!=='Offer'||r.sku!==info.sku||r.url!==info.page||r.priceCurrency!=='CNY'||list.priceCurrency&&list.priceCurrency!=='CNY'||!moneyOK(r.price)||/Discontinued/i.test(r.availability))continue
      const stock=({'https://schema.org/InStock':'有货','https://schema.org/OutOfStock':'无货','https://schema.org/PreOrder':'预订'})[r.availability]
      offers.push(makeOffer(info,r.name,r.price,stock,undefined,'原厂公开商品信息'))
    }
    const images=(Array.isArray(obj.image)?obj.image:[]).map(url=>({url,app:fmtApp(String(url).replaceAll('_',' '))}))
    const title=clean(html.match(/<h1\b[^>]*>([\s\S]{1,1000}?)<\/h1>/i)?.[1])
    if(!title.includes('('+info.sku+')'))return
    return card(info,{rrid:prop('RRID'),host:species(prop('宿主'))[0],clonality:cloneType(obj.name),apps:apps(prop('验证应用')),species:species(prop('反应物种')),
      reported:cited(html.match(/(?:href="#PublicationShow"|data-tabsname="#Publication")[^>]*>[\s\S]{0,220}?文献引用\s*\(([\d,]+)\)/)?.[1]),images,papers:[]},offers.filter(Boolean))
  }
}
export function cstCandidates(xml,query){
  const results=[]
  const terms=(query.names||targetNames(query.gene)).map(targetKey).filter(t=>t.length>=2&&t.length<=60)
  for(const hit of xml.matchAll(/<loc>(https:\/\/www\.cellsignal\.cn\/products\/primary-antibodies\/([a-z0-9-]{2,165})\/(\d{3,7}))<\/loc>/gi)){
    const name=hit[2].replaceAll('-',' ')
    const folded=targetKey(name)
    if(!terms.some(t=>folded.includes(t)))continue
    if(!primaryName(name))continue
    const p=entry('cst',hit[3],hit[1],name,query)
    if(p)results.push(p)
  }
  return bySku(results).sort((a,b)=>Number(/phospho|acetyl|methyl/i.test(a.name))-Number(/phospho|acetyl|methyl/i.test(b.name))||a.name.length-b.name.length)
}
export function parseCst(html,product,date=firstDate()){
  const m=between(html,'h1').match(/^(.+?)\s*#\s*(\d{3,7})$/)
  if(!m||m[2]!==product.sku||!matchesTarget(m[1],{gene:product.gene,names:product.names}))return
  const info={...product,name:m[1],date}
  // Do not infer an assay from the product-level list of applications.
  // Image URLs must be the matching page's own structured gallery.
  const images=[]
  const canonical=html.match(/<link\b(?=[^>]*\brel="canonical")[^>]*>/i)?.[0]
  const og=html.match(/<meta\b(?=[^>]*\b(?:name|property)="og:image")[^>]*>/i)?.[0]
  let props=[]
  if(attr(canonical,'href')===product.page){
    for(const section of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/ig)){
      let data
      try{data=JSON.parse(section[1])}catch{continue}
      if(data?.['@type']!=='Product'||data.category!=='Primary Antibodies'||String(data.productID)!==info.sku||fold(clean(data.name))!==fold(m[1]))continue
      if(Array.isArray(data.additionalProperty))props=data.additionalProperty.filter(r=>r?.['@type']==='PropertyValue')
      if(Array.isArray(data.image)&&data.image[0]&&data.image[0]===attr(og,'content')){
        for(const url of data.image.slice(0,8))images.push({url,app:''})
      }
      break
    }
  }
  const value=k=>props.find(r=>r.name===k)?.value||''
  const cstApplications=String(value('APPLICATIONS')).split(',').map(s=>({W:'WB',IHC:'IHC',IF:'ICC',F:'FC',IP:'IP',ChIP:'ChIP',ELISA:'ELISA'})[s]).filter(Boolean)
  const cstSpecies=String(value('REACTIVITY')).split(',').map(s=>({H:'Human',M:'Mouse',R:'Rat'})[s]).filter(Boolean)
  // The product background bibliography does not show use of the antibody.
  const summary=clean(html.split(/<h1\b/i)[1]?.slice(0,37000)).split('Product Information')[0]
  return card(info,{clone:m[1].match(/\(([A-Z0-9.-]{3,18})\)/)?.[1],host:species(value('SOURCE'))[0]||species(m[1])[0],clonality:cloneType(m[1]),
    apps:cstApplications.length?cstApplications:apps(summary.split('Filter:')[1]?.split('Product Specifications')[0]),species:cstSpecies.length?cstSpecies:species(summary.split('Species Cross-Reactivity Key:')[1]),images,papers:[]})
}
export function enrichAtlas(html,profile,date=firstDate()){
  const page=vendorPage(profile.seller,profile.brand,profile.sku)
  if(!page||profile.brand!=='Atlas Antibodies'||!html.includes(profile.sku))return
  const images=[]
  for(const m of html.matchAll(/<meta\s+[^>]*property="og:image"[^>]*>/ig)){
    const url=attr(m[0],'content')
    const app=fmtApp(url.split('/').pop().replaceAll('_',' '))
    if(app)images.push({app,url})
  }
  const native=figures(profile,images)
  if(!native.length)return
  return normalizeProfile({...profile,images:[...native,...profile.images.filter(i=>!i.vendor)],apps:uniq([...profile.apps,...native.map(i=>i.app)]),store:{page,checked:date,attempted:date,status:'unlisted'}})
}
export function beyoCards(rows,query,date=firstDate()){
  const out=[]
  for(const row of rows){
    if(row.provider!=='beyo'||row.brand!=='Beyotime'||!primaryName(row.name)||!approvedSku(row.sku))continue
    const page='https://www.beyotime.com/product/'+row.sku+'.htm'
    const e=entry('beyo',row.sku,page,row.name,query)
    if(!e)continue
    const c=card({...e,date},{host:species(row.name)[0],clonality:cloneType(row.name),images:[],papers:[],apps:/BeyoIHC/i.test(row.name)?['IHC']:[]},rows.filter(r=>r.sku===row.sku&&r.brand==='Beyotime'&&r.name===row.name))
    if(c)out.push(c)
  }
  return bySku(out)
}
