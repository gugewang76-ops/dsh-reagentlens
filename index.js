import {sellerFields,compareReports} from './src/reports.js'
import {quickSearch} from './src/fastsearch.js'
import {unpackChina,findItems} from './src/china.js'
import {createCatalog} from './src/ab-sources.js'
import {createAntibodies} from './src/ab-service.js'
import {normalizeProfile} from './src/antibodies.js'
import {createArchive} from './src/archive.js'
import {archiveReported,withWarehouse} from './src/warehouse.js'
import {createRunner} from './src/fast.js'
import {toolFacade} from './src/procure.js'
import {registerFast} from './src/rpc.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { clean, materialInfo, search, trace, unitCost, papers, paperQuery, manufacturerAliases, restricted, unavailable } from './src/core.js'

export const name = 'reagentlens'
export const inject = ['tools', 'skills']
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const products = JSON.parse(read('./src/catalog.json'))
const evidence = JSON.parse(read('./src/evidence.json'))
const antibodies=[...JSON.parse(read('./src/atlas-cards.json')),...JSON.parse(read('./src/brand-cards.json'))].map(normalizeProfile).filter(Boolean)
const china=unpackChina(JSON.parse(read('./src/china.json')))
const output = {schema:{type:'string'}, render:(_args, value)=>[{type:'text', text:value}]}
// Display labels retain original punctuation and trademarks. Matching still
// normalises compatibility forms via clean() and norm().
const label=value=>value.normalize('NFC').trim()
const str = description => ({type:'string',description})
const object = (properties,required) => ({type:'object',properties,required,additionalProperties:false})

// Query only the open-access subset. Never return article text, unrelated
// materials or protocols, and never treat local matches as validation.
const publicPmcId=id=>typeof id==='string'&&/^PMC[1-9][0-9]{0,10}$/.test(id)
const fold=s=>clean(s).toLowerCase().replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ')
const escaped=s=>s.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&')
export function locateProduct(document,pmcid,product){
  if(!publicPmcId(pmcid)||document?.id!==pmcid||!Array.isArray(document.passages))return null
  const code=fold(product.sku)
  if(!code||!fold(product.brand))return null
  const sku=new RegExp('(?<![a-z0-9_-])'+escaped(code)+'(?![a-z0-9_-])','g')
  const brands=manufacturerAliases(product.brand).map(value=>({value,
    pattern:new RegExp('(?<![a-z0-9])'+escaped(fold(value))+'(?![a-z0-9])')}))
  for(const passage of document.passages){
    const section=String(passage?.infons?.section_type??'').toUpperCase()
    const table=passage?.infons?.type==='table'
    if((section!=='METHODS'&&!table)||typeof passage?.text!=='string'||!Number.isSafeInteger(passage.offset)||passage.offset<0)continue
    const text=fold(passage.text)
    for(const match of text.matchAll(sku)){
      const window=text.slice(Math.max(0,match.index-120),match.index+code.length+120)
      const brand=brands.find(x=>x.pattern.test(window))
      if(brand)return {pmcid,sku:product.sku,brandTerm:brand.value,section:table?'表格':'方法',
        passageOffset:passage.offset,url:'https://pmc.ncbi.nlm.nih.gov/articles/'+pmcid+'/',
        confidence:'厂商词与完整货号在同段近邻出现，需打开原文核实产品、用途和语境。'}
    }
  }
  return null
}
async function openRecord(pmcid,signal){
  if(!publicPmcId(pmcid))throw Error('Invalid PMCID')
  const res=await fetch('https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/BioC_json/'+pmcid+'/unicode',
    {signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
  const max=2*1024*1024
  if(!res.ok||!/^application\/json\b/i.test(res.headers.get('content-type')||'')||Number(res.headers.get('content-length'))>max){
    await res.body?.cancel()
    throw Error('No public BioC record')
  }
  const decoder=new TextDecoder()
  let text='',bytes=0
  for await (const chunk of res.body){
    bytes+=chunk.byteLength
    if(bytes>max)throw Error('Oversize article')
    text+=decoder.decode(chunk,{stream:true})
  }
  const doc=JSON.parse(text+decoder.decode())?.[0]?.documents?.[0]
  if(doc?.id!==pmcid||!Array.isArray(doc.passages))throw Error('Unmatched identifier')
  return doc
}
async function locateCandidates(lit,product,signal,deadline){
  const candidates=lit.results.filter(r=>(r.openAccess||r.tryBioC)&&publicPmcId(r.pmcid)&&!restricted(r.title)).slice(0,2)
  const checks={requested:0,readable:0,nearby:0,notice:'仅抽查前两篇合适的开放全文。无法读取或未定位均不能排除使用。'}
  const stop=AbortSignal.timeout(5700)
  for(const r of candidates){
    signal?.throwIfAborted()
    if(deadline.aborted||stop.aborted)break
    checks.requested++
    try{
      const timeout=AbortSignal.any([deadline,stop,AbortSignal.timeout(2800),...(signal?[signal]:[])])
      const doc=await openRecord(r.pmcid,timeout)
      checks.readable++
      const found=locateProduct(doc,r.pmcid,product)
      if(found){r.productLead=found;checks.nearby++}
      else r.locationStatus='未在可读方法段或表格定位到近邻组合'
    }catch{signal?.throwIfAborted();r.locationStatus='开放全文本轮未能读取'}
  }
  return checks
}

const brandKey=brand=>{
  const value=clean(brand).toLowerCase()
  const families={'赛默飞':'thermo fisher','碧云天':'beyotime','三鹰':'proteintech','武汉三鹰':'proteintech','普洛麦格':'promega','西格玛':'sigma-aldrich'}
  return Object.hasOwn(families,value)?families[value]:manufacturerAliases(value)[0].toLowerCase()
}
export async function lookup({query,region='',literature=false,manufacturer=''}, {signal,fast=false,productScope}={}) {
  signal?.throwIfAborted()
  if (typeof query!=='string' || !clean(query) || query.length>125 || !['','CN','US','JP','GLOBAL'].includes(region)) throw Error('请输入单个产品名或货号，以及可选的 CN、US 或 JP 地区。')
  if (typeof manufacturer!=='string' || manufacturer.length>80) throw Error('请填品牌简称。')
  if (restricted(query+' '+manufacturer)) return JSON.stringify({notice:unavailable})
  const rows = search(products,query,'',region).filter(p=>!manufacturer || brandKey(p.brand)===brandKey(manufacturer))
  const data = {query,region,matched:rows.length,products:rows.slice(0,8).map(p=>{
    const {aliases,...item} = p
    return {...item,packs:p.packs.map(b=>({...b,unit:unitCost(b)})),documentedUses:trace(p,evidence)}
  }),notice:'仅含少量官网历史快照和原文样例。价格为空需询价。联网调研请继续用 DSH 搜索与打开厂商官网，不得将命中数当成引用数。'}
  if (literature === true) {
    // A common name can have just one local match. That alone is not
    // evidence that the caller wanted that one catalog number.
    const exact=rows.find(p=>[p.sku,p.rrid].some(id=>id&&id.toLowerCase()===clean(query).toLowerCase().replace(/^rrid:\s*/,'')))
    const brand=brandKey(manufacturer)===clean(manufacturer).toLowerCase()?clean(manufacturer):brandKey(manufacturer)
    const scope=productScope||exact||(brand?{sku:query,brand}:null)
    const deadline=AbortSignal.timeout(18400)
    try {
      data.literature=fast?await quickSearch(query,scope,signal):await papers(query,scope,signal)
      if(scope&&data.literature.results.length)
        data.literature.openTextCheck=await locateCandidates(data.literature,scope,signal,deadline)
    }
    catch(error){
      signal?.throwIfAborted()
      const status=error.status
      const detail=status===429?'服务限流，请稍后再试':status?'服务响应 HTTP '+status:
        error.name==='TimeoutError'||error.cause?.code==='UND_ERR_CONNECT_TIMEOUT'?'连接超时，稍后可重试':'暂时无法读取结果'
      data.literatureError='Europe PMC '+detail+'。不能推断无文献。'
      data.literatureLink='https://europepmc.org/search?query='+encodeURIComponent(paperQuery(query,scope))
    }
  }
  return JSON.stringify(data)
}
export async function sheet({title,items},{signal}={}) {
  signal?.throwIfAborted()
  if(typeof title!=='string'|| !clean(title) || title.length>180 || !Array.isArray(items) || !items.length || items.length>24) throw Error('请填写清单名称和 1 至 24 项材料。')
  if (restricted(title)) throw Error(unavailable)
  const seen=new Set(), list=[]
  for (const i of items) {
    if(typeof i?.name!=='string'||typeof i.role!=='string'||!clean(i.name)||!clean(i.role)||i.name.length>100||i.role.length>140) throw Error('逐项填写简短名称与用途。')
    if (restricted(i.name+' '+i.role)) throw Error(unavailable)
    const id=clean(i.name).toLowerCase()
    if(!seen.has(id)){
      const {name,role,candidate,scope}=materialInfo({name:label(i.name),role:label(i.role)},products)
      list.push(candidate?{name,role,evidenceStatus:scope}:{name,role})
    }
    seen.add(id)
  }
  return JSON.stringify({title:label(title),items:list})
}

// Keep model-reported comparisons out of the reviewed catalog. Links in the CSV
// are plain text, not clickable DOM supplied by model output.
export async function quotes({offers},{signal}={}) {
  signal?.throwIfAborted()
  if(!Array.isArray(offers)||!offers.length||offers.length>16) throw Error('每次整理 1 至 16 个报价。')
  const required=['name','brand','sku','size','region','currency','date','source','note']
  const results=offers.map(offer=>{
    const row={}
    for(const key of required){
      const raw=offer?.[key]
      if(typeof raw!=='string'||!clean(raw)||raw.length>(key==='source'?900:200)) throw Error('请核对 '+key)
      row[key]=['name','brand','size','note'].includes(key)?label(raw):clean(raw)
    }
    if (restricted([row.name,row.note,row.brand,row.sku].join(' ')))throw Error(unavailable)
    const url=new URL(row.source)
    if(url.protocol!=='https:'||url.username||url.password||url.port||!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname)
        ||/(^|\.)(local|localhost|internal|citeab\.com|deepbiogroup\.com)$/i.test(url.hostname)) throw Error('请提供公开厂商或商家的 HTTPS 商品页。')
    if(!/^\d{4}-\d\d-\d\d$/.test(row.date)||!Number.isFinite(Date.parse(row.date))||new Date(row.date).toISOString().slice(0,10)!==row.date||row.date>new Date(Date.now()+86400000).toISOString().slice(0,10))throw Error('请核对日期。')
    if(offer.price!=null&&(!(Number.isFinite(offer.price)&&offer.price>0)||!/^[A-Z]{3}$/.test(row.currency)))throw Error('请核对币种和公开价格，询价时省略 price。')
    return {...row,...sellerFields(offer),price:offer.price??null,domain:url.hostname}
  })
  return JSON.stringify({offers:compareReports(results),notice:'对话补查，未自动验证。仅比较查阅日相同、同品牌货号包装、商家不同的中国大陆人民币公开标价。与程序核价分列。'})
}

export function apply(ctx) {
  const args={products,evidence,china,lookup}
  const archive=createArchive()
  let native
  ctx.inject?.(['web','agentDefaultModel'],child=>{
    const provider=()=>child.agentDefaultModel.currentSelection()?.provider
    const access={ready:()=>child.web.searchReady(provider()),search:(request,signal)=>child.web.search({...request,llmProvider:provider()},signal)}
    native=access
    return ()=>{if(native===access)native=undefined}
  })
  ctx.effect?.(()=>()=>archive.close(),'reagentlens: close archive')
  const catalog=createCatalog()
  const antibodySearch=createAntibodies({archive,cards:antibodies,lookup,catalog})
  const make=host=>{
    const warehouse=withWarehouse({run:createRunner({host,...args}),archive,products,china,findItems,web:()=>native,refreshOffers:catalog.refreshOffers})
    const service=(request,signal)=>['antibodies','antibodyPapers','antibodyHistory','antibodyProgress'].includes(request?.op)?antibodySearch(request,signal):warehouse(request,signal)
    service.explore=warehouse.explore
    service.antibodies=antibodySearch
    return service
  }
  const run=make(ctx)
  registerFast(ctx,make,archive)
  const file = './skills/reagentlens/SKILL.md'
  const [meta,content] = read(file).slice(4).split('\n---\n')
  const provider = 'dsh-reagentlens'
  const summary = {name,provider,source:'bundled',description:meta.split('description: ')[1].trim(),
    invocation:{userInvocable:true,modelInvocable:true},
    resourceBase:{kind:'directory',path:fileURLToPath(new URL('./skills/reagentlens',import.meta.url)).replaceAll('\\','/')}}
  ctx.skills.registerProvider(()=>({name:provider,
    async list(){return {complete:true,candidates:[{...summary,rank:600,locator:fileURLToPath(new URL(file,import.meta.url))}]}},
    async get(candidate){if(candidate.name===name) return {...summary,content}}
  }))
  ctx.tools.register({name:'reagent_lookup',description:'Research ordinary laboratory reagents, antibodies, kits, compounds and supplies with Reagent Warehouse. Use antibody=true to research a public target across manufacturers, with original verification images, product references, China prices by pack and automatic archive. Supports target, clone, RRID or SKU. Read the reagentlens skill. Use domestic for offline China channels. Use verify=true for any product, including unlisted SKUs. Checks the private archive, refreshes China sellers, prices, stock, lead times and papers, then saves public results. May use one DSH search. Do not repeat completed searches. No high-risk biological work.',
    parameters:object({query:str('A single public reagent, brand + SKU, RRID or alias. No private project details.'),antibody:{type:'boolean',description:'Automatically research antibody products, evidence and domestic quotes by target. Use verify=true to force fresh results.'},manufacturer:str('Optional exact brand only if query is a catalog number. Even outside the curated catalog this enables a paired Methods search.'),region:str('Optional catalog region CN, US, JP. Omit for all.'),domestic:{type:'boolean',description:'China procurement channel lookup. Offline unless verify is true.'},province:str('China mainland short province e.g. 江苏. Omit for all.'),city:str('Optional exact city or district from manufacturer listing, e.g. 苏州. Pass province as well.'),customer:str('科研 or 企业. Optional.'),verify:{type:'boolean',description:'Use true for online public research including unknown SKUs. Refresh price, stock and delivery and save evidence. Up to four catalog paper searches.'},extended:{type:'boolean',description:'Allow at most one DSH web search if needed. May use model tokens. Defaults true for verify.'},literature:{type:'boolean',description:'For literature searches. Sends public keywords to Europe PMC and up to two public PMC identifiers to NCBI BioC for paired searches. Prefer 2–5 English terms for an assay, or one exact SKU with manufacturer. Defaults to false.'}},['query']),
    output,timeoutMs:55000,execute:toolFacade(products,china,run,lookup,!!ctx.inject)})
  ctx.tools.register({name:'reagent_list',description:'Show a clickable shopping-research list in Reagent Warehouse after routine low-risk assay planning. SKUs are suggestions only: never infer an exact paper SKU from a product name. No purchase. Provide concise material names, purpose and optionality, no steps, sequences or quantities.',
    parameters:object({title:str('A short title for the materials list'),items:{type:'array',items:object({name:str('Only one short searchable product name or SKU, no parentheses or usage notes'),role:str('Purpose, optionality or compatibility note, at most 140 characters')},['name','role'])}},['title','items']),
    output,execute:sheet})
  ctx.tools.register({name:'reagent_quotes',description:'Add missing public offers from actual manufacturer or seller product pages just checked. No search snippets, estimates or purchases. Label unverified. Programmatically checked offers already have a card.',
    parameters:object({offers:{type:'array',items:object({
      name:str('Research product'),brand:str('Manufacturer'),sku:str('Catalog number'),size:str('One package size'),
      region:str('Country or market'),currency:str('ISO 4217 currency or unknown for inquiry'),date:str('YYYY-MM-DD date checked'),
      price:{type:'number',description:'Positive price for this pack only. Omit if a quote is needed.'},
      source:str('Public product HTTPS URL without personal identifiers'),note:str('Application, price conditions and compatibility caveats'),
      seller:str('Exact public business name. For a China listing use CN for region.'),
      contact:str('Published company landline or sales email only. No personal numbers.'),
      stock:str('Inventory shown for this pack. Omit if unknown.'),lead:str('Public lead time, not inferred from inventory.'),
      basis:str('One of 公开标价, 条件优惠, 协议价, 区间价, 待询. Only a single unconditional pack price can be 公开标价.')
    },['name','brand','sku','size','region','currency','date','source','note'])}},['offers']),
    output,execute:async(a,opt)=>archiveReported(archive,await quotes(a,opt))})
}
