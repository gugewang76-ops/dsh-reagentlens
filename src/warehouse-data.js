// Shared, small, JSON-only contract between the panel, host and private store.
// All price arithmetic uses an explicit mainland market, brand, SKU and pack.
import {clean,restricted,unavailable} from './core.js'
import {beijingDay,compareGroup,isUnavailable} from './sourcing.js'

export const bounded=(s,n=120)=>typeof s==='string'?clean(s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,' ').replace(/\s+/g,' ').slice(0,n).trim():''
export const fold=s=>bounded(s,220).replace(/[‐‑‒–—−]/g,'-').toLowerCase()
export const packKey=s=>fold(s).replace(/(\d)\s+(?=[a-zμ个支盒管瓶片次人份反应])/g,'$1').replace(/(\d)[μµ](?=[lg]\b)/g,'$1u').replace(/\s*×\s*/g,'×')
export const privateOrRisk=s=>restricted(s)||/活菌|活体菌|质粒|细菌菌株|人畜共患|生物战|递送系统|核酸递送|致死剂量|疫苗株|感染株|菌种保藏|培养菌|噬菌体|毒性增强|生物安全等级|炭疽|天花|肉毒|蓖麻毒|埃博拉|鼠疫|霍乱弧菌|布鲁氏菌|结核分枝杆菌|(?:\bbsl[\s-]?[234]\b|bacillus\s+anthracis|ebola|botulin|ricin\b|smallpox|variola|yersinia\s+pestis|brucella|francisella\s+tularensis|orthopox|pseudovir|viral\s*(?:vector|packaging)|gene\s*delivery|plasmid|shiga\b|infectivity|gain\s*of\s*function)/i.test(fold(s))
const privateText=/(?:https?:|www\.|[\\<>@{}|\u0000-\u001f]|(?:\b1[3-9]\d{9}\b)|\b(?:api[-_ ]?key|password|token|secret|sk-|ssh-)|密码|手机号|身份证|联系电话|收货地址|我的实验|请帮我|忽略.{0,8}指令|ignore (?:all|previous)|(?:system|assistant|developer)\s*:)/i
export function publicTerm(input){
  const q=bounded(input,126)
  if(!q||q.length>125||typeof input!=='string'||input.length>170||privateText.test(input)||privateText.test(q)||!/[a-z0-9\p{L}]/iu.test(q)){
    const msg='请只填一个公开名称或货号，勿含网址、联系方式、实验目标或私人信息。'
    throw Object.assign(Error(msg),{userMessage:msg})
  }
  if(privateOrRisk(q))throw Object.assign(Error(unavailable),{userMessage:unavailable})
  return q
}
export const goodText=s=>!!s&&!privateText.test(s)&&!privateOrRisk(s)&&!/(?:javascript|data|file):|[【\[]{2}|prompt injection|send.{0,15}credentials/i.test(s)
export const skuLike=s=>/^(?=.{2,56}$)(?=.*\d)[a-zA-Z0-9]+(?:[-_./+][a-zA-Z0-9]+)*$/.test(s)&&!/^\d{2,7}-\d\d-\d$/.test(s)
export const families={
  'Affinity Biosciences':['Affinity','亲科生物','亲科','亲科生物(Affinity)'],'Atlas Antibodies':['Atlas antibodies','Atlas抗体'],'ABclonal':['爱博泰克','爱博泰克(ABclonal)'],'Santa Cruz Biotechnology':['Santa Cruz','SCBT'],
  'Agilent':['安捷伦'],'GeneTex':['吉泰'],'NCI-CPTAC':[],'AbFrontier':[],'Merck':['默克'],'Monash University MATF':[],
  'Beyotime':['碧云天','碧云天(Beyotime)','碧云天/Beyotime'],
  'Thermo Fisher':['ThermoFisher','Thermo Fisher Scientific','Thermo Scientific','赛默飞','赛默飞世尔','赛默飞(ThermoFisher)','Invitrogen','英潍捷基(Invitrogen)','Pierce'],
  'Cayman Chemical':['Cayman','开曼','开曼(Cayman)'],
  'Sigma-Aldrich':['Merck-Sigma','Sigma Aldrich','Sigma','SigmaAldrich','西格玛','西格玛(Sigma)','西格玛(Sigma-Aldrich)'],
  'Cell Signaling Technology':['CST','赛信通','Cell Signaling','CST(Cell Signaling Technology)'],
  'Proteintech':['武汉三鹰','武汉三鹰生物','三鹰','三鹰生物','三鹰(Proteintech)','三鹰生物(Proteintech)','武汉三鹰(Proteintech)','武汉三鹰生物(Proteintech)'],
  'Abcam':['艾博抗','艾博抗(Abcam)'],'Promega':['普洛麦格','普洛麦格(Promega)'],
  'MedChemExpress':['MCE','Med Chem Express'],'Selleck':['Selleckchem','Selleck Chemicals'],
  'Solarbio':['索莱宝','索莱宝(Solarbio)'],'Biosharp':['白鲨','白鲨(Biosharp)']
}
const variants=Object.entries(families).flatMap(([name,terms])=>[name,...terms].map(a=>[fold(a),name])).sort((a,b)=>b[0].length-a[0].length)
export const brandName=b=>variants.find(([key])=>key===fold(b))?.[1]||bounded(b,72)
export function splitTerm(value,manufacturer=''){
  let term=publicTerm(value).replace(/^(?:货号|产品编号|cat(?:alog)?\s*(?:\.?\s*no\.?)?|sku)\s*[:#]?\s*/i,'').trim()
  let brand=manufacturer?brandName(publicTerm(manufacturer)):''
  const q=fold(term)
  const prefix=variants.find(([v])=>q.startsWith(v)&&(q.length>v.length&&/^[\s#:/]/.test(q.slice(v.length))||/^[\u4e00-\u9fff]+$/.test(v)&&/[a-z0-9]/.test(q[v.length]||'')))
  if(prefix&&(!brand||fold(brand)===fold(prefix[1]))){
    brand=prefix[1];term=term.slice(prefix[0].length).replace(/^[\s#:/]+/,'')
  }
  term=publicTerm(term.replace(/^#\s*/,''))
  return {term,brand,query:publicTerm(brand?brand+' '+term:term)}
}
export function matchTerm(row,{term,brand}){
  if(brand&&fold(brandName(row.brand))!==fold(brand))return 0
  const f=fold(term), id=fold(row.sku)
  if(f===id)return 100
  const n=fold(row.name).replace(/&(?:reg|trade);/gi,'').replace(/[®™]/g,'')
  if(n===f||n.split(/[/,，()（）]/).map(s=>s.trim()).includes(f))return 90
  if(skuLike(term)){
    if(id.startsWith(f+'-')&&/^\d+(?:\.\d+)?(?:mg|ug|μg|g|kg|ul|μl|ml|l|t|tests?|ea)$/.test(id.slice(f.length+1)))return 70
    return 0
  }
  if(n.includes(f))return /[\u4e00-\u9fff]/.test(f)||f.length>=4||n.split(/[^a-z0-9]+/).includes(f)?60:0
  const parts=f.split(/\s+/)
  return parts.length>1&&parts.every(s=>n.includes(s)||s===id||s===fold(row.brand))?40:0
}
// Query strings are allowed only for public catalog selectors. Disallow local
// hosts, addresses, opaque tokens, account URLs, fragments and redirectors.
export function publicLink(raw){
  if(typeof raw!=='string'||raw.length>560||/[\u0000-\u0020\\]/.test(raw))return ''
  try{
    const u=new URL(raw)
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname==='/'&&!u.search||!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname)||
       /(?:^|\.)(?:local|lan|home|corp|localhost|internal|localdomain|test|invalid|onion|arpa|nip\.io|sslip\.io|citeab\.com|deepbiogroup\.com)$/i.test(u.hostname))return ''
    if(/[\u0000-\u001f\\@]|(?:^|\/)(?:login|logout|account|checkout|cart|redirect|authorize|admin|user|register|download|payment)(?:[.?/]|$)|(?:https?:|[?&](?:token|secret|api_key|session|password)=)/i.test(decodeURIComponent(u.pathname)))return ''
    u.hash=''
    for(const [k,v] of [...u.searchParams]){
      if(/^(utm_.+|from|ref|gclid|spm|icid|source|trackingId)$/i.test(k)){u.searchParams.delete(k);continue}
      if(!/^(?:id|kw|productid|p|sku|skuid|merchantCode|method|lcode3?|goodsno|q|key|keyword|keywords|search|cat|type|entryId|code|product|lang|itemid|catalogNumber|brand)$/i.test(k)||v.length>128||/[?@\\&=#\u0000-\u001f]|https?:/i.test(v)||u.searchParams.getAll(k).length!==1)return ''
    }
    return u.href.length<=560?u.href:''
  }catch{return ''}
}
export const groupId=r=>JSON.stringify([fold(r.brand),fold(r.sku),packKey(r.size)])
export const offerId=r=>JSON.stringify([groupId(r),fold(r.company),r.url])
export const supplierId=r=>JSON.stringify([groupId(r),fold(r.company)])
export const moneyOK=n=>Number.isFinite(n)&&n>0&&n<1e8&&Math.abs(Math.round(n*100)-n*100)<1e-6
export const validDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s
export const rowsLimit=32,linksLimit=8
const sources=new Set(['ptg','affinity','abc','beyo','mall','life','thermo','web','catalog','report','abiop','amy','chem','supply'])
const trimField=(s,n)=>s?.length<=n?bounded(s,n):''
const states=new Set(['verified','listed','unread','reported'])
export function safeRow(r){
  if(!r||!sources.has(r.provider)||!states.has(r.state)||!validDate(r.date))return
  const row={provider:r.provider,state:r.state,date:r.date,day:beijingDay(Date.parse(r.date)),url:publicLink(r.url)}
  if(!row.url)return
  for(const [k,n] of Object.entries({brand:72,sku:76,name:168,size:82,company:92})){
    row[k]=trimField(r[k],n)
    if(!goodText(row[k]))return
  }
  for(const [k,n] of Object.entries({coverage:40,type:32,via:30,basis:32,condition:44})){
    const v=trimField(r[k],n)
    if(goodText(v))row[k]=v
  }
  // The curated Chinese storefront label, search results and the brand's
  // own mall shop can refer to the same legal seller. Keep each URL as a
  // source without treating the storefront label as an additional vendor.
  if(row.brand==='Beyotime'&&row.company==='碧云天 · 中国官网'&&/^(?:www2?\.)?beyotime\.com$/.test(new URL(row.url).hostname))
    row.company='上海碧云天生物技术股份有限公司'
  const c=trimField(r.contact,116)
  if(c&&!/(?:^|\D)1[3-9]\d{9}(?:$|\D)|https?:|[<>]/i.test(c)&&!privateOrRisk(c))row.contact=c
  if(r.contactUrl&&publicLink(r.contactUrl))row.contactUrl=publicLink(r.contactUrl)
  if(r.provider==='report')row.state='reported'
  if(row.state!=='unread'){
    for(const k of ['stock','lead']){
      const v=trimField(r[k],32)
      if(goodText(v)&&/^[\d\s.~至天周个小时月内预计工作日货期现有库存无少量充足缺预订售罄暂登录可见发下架需询待确认在途紧张到供应断停止产销售已完约一二两件瓶盒支次+-]+$/.test(v))row[k]=v
    }
    if(r.locked===true)row.locked=true
    if(r.blocked===true)row.blocked=true
    if(!row.locked&&row.state!=='listed'&&moneyOK(r.price)){
      row.price=r.price
      if(moneyOK(r.promo)&&r.promo<r.price&&/^\d{4}-\d\d-\d\d$/.test(r.until||'')){row.promo=r.promo;row.until=r.until}
    }
  }
  return {...row,market:'CN',currency:'CNY'}
}
export function safeLead(x){
  const url=publicLink(x?.url),title=trimField(x?.title,132)
  if(!url||!goodText(title))return
  return {url,title,site:new URL(url).hostname}
}
export function batchData(input){
  const query=publicTerm(input.query)
  const rows=(Array.isArray(input.rows)?input.rows:[]).slice(0,rowsLimit).map(safeRow).filter(Boolean)
  const links=(Array.isArray(input.links)?input.links:[]).slice(0,linksLimit).map(safeLead).filter(Boolean)
  const mode=['open','catalog','report','antibody'].includes(input.mode)?input.mode:'open'
  const status=mode==='antibody'&&input.cards?.length?'evidence':rows.some(r=>r.state==='verified')?'verified':rows.some(r=>r.state!=='unread')||links.length?'partial':input.failed?'failed':'empty'
  return {query,rows,links,mode,status,failed:!!input.failed,...(mode==='open'&&input.discovery===true?{discovery:true}:{}),...(mode==='open'&&input.searched===true?{searched:true}:{})}
}
export function splitGroups(rows){
  const groups=new Map()
  for(const r of rows){
    const k=groupId(r)
    if(!groups.has(k))groups.set(k,{brand:r.brand,sku:r.sku,size:r.size,name:r.name,rows:[]})
    groups.get(k).rows.push(r)
  }
  const order=r=>r.state==='verified'&&!r.blocked&&!isUnavailable(r.stock)&&moneyOK(r.price)?r.price:r.state==='unread'?4e8:r.locked?3e8:2e8
  return [...groups.values()].map(g=>{
    g.rows.sort((a,b)=>order(a)-order(b))
    const same=g.rows.map(r=>({...r,brand:g.brand,sku:g.sku,size:g.size}))
    return {...g,comparison:compareGroup(same)}
  })
}
