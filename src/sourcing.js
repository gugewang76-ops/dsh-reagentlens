// The client and host use the same matcher and arithmetic. Only registered
// China sources may enter this table. Model text never supplies a price or URL.
import directory from './commercial.json' with {type:'json'}
import {clean,restricted} from './core.js'
import {findChannels,rowsFor,packCode} from './china.js'

export const beijingDay=(ms=Date.now())=>new Date(ms+28800000).toISOString().slice(0,10)
const valid=n=>Number.isFinite(n)&&n>0&&n<100000000&&Math.abs(Math.round(n*100)-n*100)<0.00001
const fen=n=>Math.round(100*n)
const unique=(rows,key)=>[...new Map(rows.map(r=>[key(r),r])).values()]
const byCompany=(a,b)=>Number(!!(b.contact||b.business))-Number(!!(a.contact||a.business))
const officeContact=r=>r.contact?{via:r.via||(r.type==='厂家列名'?'单位直联':r.type==='国内商品页'?'厂商客服':'业务咨询'),contact:r.contact,contactUrl:r.contactUrl||r.url}
  :r.business?.contact?{via:'单位总机或业务联络',contact:r.business.contact,contactUrl:r.business.url}
  :r.office?.contact?{via:'品牌转询',contact:r.office.contact,contactUrl:r.office.url}
  :{via:'联系方式',contact:'查看来源或在线询价',contactUrl:r.shop||r.url}
export const authorization=brand=>Object.hasOwn(directory.authorization,brand)?directory.authorization[brand]:undefined
export const dealerRow=r=>({...r,...officeContact(r)})
export const isUnavailable=s=>/^(?:0+(?:\.0+)?(?:件|支|个|瓶|盒)?|无货|缺货|暂缺|售罄|已?下架|暂?无库存|已?停止(?:销售|供应)|已?停产|断货|暂时缺货|已售完)$/.test(s||'')
export const stockText=s=>!s?'待确认':/^9{3,}$/.test(s)?'页面 '+s+'，疑似占位':/^\d+$/.test(s)?'页面 '+s:s
export const leadText=s=>s==='现货'?'页面称现货，到货日待询':s||'待确认'
export const amount=n=>'¥'+Number(n).toLocaleString('zh-CN',{maximumFractionDigits:2,minimumFractionDigits:Number.isInteger(n)?0:2})
export const priceText=x=>x.price!=null?amount(x.price):x.display!=null?'标值 '+x.display+'，币种待核':x.locked?'登录可见':'待询价'
export const marketPages=(p,china)=>{
  const record=china.rows.find(r=>p.brand===r.brand&&p.sku===r.sku&&r.type==='国内商品页')
  if(!record)return []
  return directory.pages.filter(d=>d.sku===p.sku&&d.brand===p.brand).map(d=>{
    const channel=d.url?directory.sellers[d.site]:record
    const business=Object.hasOwn(directory.companies,channel.company)?directory.companies[channel.company]:null
    const url=d.url||record.url
    return {...d,channel:{...channel,url,...(business?{business}:{})},url,id:d.site+'-'+(d.code||p.sku)}
  })
}
// Same public market, same package and same time context only. Mark
// conditional offers explicitly. A promotion never counts as a second seller.
export function compareGroup(rows,today=beijingDay()){
  if(new Set(rows.map(r=>[r.brand,r.sku,r.size].join('|'))).size!==1)return {count:0}
  const eligible=rows.filter(r=>r.currency==='CNY'&&r.market==='CN'&&valid(r.price)&&!r.locked&&!r.blocked&&!isUnavailable(r.stock)&&['verified','snapshot'].includes(r.state))
  if(!eligible.length)return {count:0}
  const source=rows.some(r=>r.state==='verified'||r.state==='unread')?'verified':'snapshot'
  const latest=eligible.filter(r=>r.state===source).map(r=>r.day).sort().at(-1)
  if(!latest)return {count:0}
  const ranked=eligible.filter(r=>r.state===source&&r.day===latest&&r.day<=today&&Date.parse(today)-Date.parse(r.day)<=(source==='snapshot'?30:1)*86400000)
    .sort((a,b)=>fen(a.price)-fen(b.price))
  const seen=new Set()
  const regular=ranked.filter(r=>!seen.has(r.company)&&seen.add(r.company))
  if(!regular.length)return {count:0}
  const best=regular[0].price, high=regular.at(-1).price
  const promo=regular.filter(r=>valid(r.promo)&&r.until&&r.until>=today&&r.promo<best).sort((a,b)=>a.promo-b.promo)[0]
  return {count:regular.length,best,day:latest,spread:(fen(high)-fen(best))/100,source,
    suppliers:regular.filter(r=>r.price===best).map(r=>r.company),
    ...(promo?{deal:{company:promo.company,price:promo.promo,until:promo.until,save:(fen(best)-fen(promo.promo))/100}}:{})}
}

function line(r,size,obs,state,date,today,extra={}){
  const live=state==='verified',failed=!live&&state!=='snapshot'
  const day=date?.includes('T')?beijingDay(Date.parse(date)):date
  const amountOK=!failed&&valid(obs?.price)
  const hasOffer=amountOK&&obs.promo<obs.price&&valid(obs.promo)
  const unknownEnd=hasOffer&&live&&obs.undated===true&&!obs.until
  const promo=unknownEnd||hasOffer&&/^\d{4}-\d\d-\d\d$/.test(obs.until)&&obs.until>=today
  return {company:r.company,business:r.business,type:r.type,url:r.url,shop:r.shop,coverage:r.coverage,...officeContact(r),size,state,date,day,market:'CN',
    ...(amountOK?{price:obs.price,currency:'CNY'}:{}),
    ...(live&&obs?.reused===true?{reused:true}:{}),
    ...(promo?{promo:obs.promo,until:obs.until,...(unknownEnd?{undated:true}:{}),condition:obs.condition||'网页优惠'}:{}),
    ...(!failed&&valid(obs?.display)?{display:obs.display}:{}),
    ...(!failed?{stock:obs?.stock,lead:obs?.lead,locked:obs?.locked}:{}),...extra}
}
export function filterChannels(rows,products,q,filters={}){
  const {province='',city='',customer=''}=filters
  return findChannels(rows,products,{query:q,province,city,customer})
}
// Only the brand can be known for an uncatalogued item. Never borrow a
// neighbouring SKU, an unrelated regional quote or an unverified model link.
export function brandOnly(china,query,filters={}){
  if(!clean(query)||restricted(query))return []
  const rows=filterChannels(china.rows,[],query,filters).filter(r=>!r.sku&&!r.general)
  if(!rows.length||new Set(rows.map(r=>r.brand)).size!==1)return []
  return unique([...rows].sort((a,b)=>Number(b.type==='厂家列名')-Number(a.type==='厂家列名')||byCompany(a,b)),r=>r.company+'|'+r.coverage).map(dealerRow)
}
export function buyBook(p,china,filters={},today=beijingDay()){
  const routes=rowsFor(china.rows,p.brand,p.sku,filters.province,filters.customer,filters.city)
  const agents=unique(routes.filter(r=>r.type==='厂家列名'||r.type==='供应商目录').sort(byCompany),r=>r.company+'|'+r.coverage).map(dealerRow)
  const official=routes.find(r=>r.sku&&r.type==='国内商品页')
  const warning=routes.find(r=>r.type==='地区限制')
  const legacy=Boolean(p.current&&!Array.isArray(p.market))
  const online=Array.isArray(p.market)||legacy
  const offers=[]
  const groups=new Map(p.packs.map(r=>[r.size,[]]))
  const add=row=>{
    row.brand=p.brand;row.sku=p.sku
    if(!groups.has(row.size))groups.set(row.size,[])
    groups.get(row.size).push(row)
  }
  const pages=warning?[]:marketPages(p,china)
  if(official&&!pages.some(s=>s.channel.type==='国内商品页')){
    const current=p.current
    const same=p.packs.length===1&&p.packs[0].region==='CN'&&p.packs[0].currency==='CNY'&&p.url===official.url
    const r={...official}
    if(!r.contact&&Object.hasOwn(directory.phones,p.brand)){
      const info=directory.phones[p.brand]
      r.contact=info.contact;r.contactUrl=info.url
    }
    for(const pack of p.packs){
      const code=packCode(p.sku,pack.size)
      const snapshot=same&&pack.price!=null?{price:pack.price,...directory.official[p.sku]}:{}
      const actual=same&&online?current:null
      const status=actual?.state==='verified'?'verified':actual?'unread':valid(snapshot.price)?'snapshot':'enquiry'
      add(line(r,pack.size,actual||snapshot,status,actual?.date||p.checked,today,{
        code,note:actual?.note||(status==='enquiry'?'按此包装询价，国内销售规格与可售状态待核。':''),
        history:status==='unread'&&snapshot.price?{price:snapshot.price,checked:p.checked}:undefined
      }))
    }
  }
  let filtered=0
  for(const source of pages){
    const r=source.channel
    if(r.province&&filters.province&&r.province!==filters.province){filtered++;continue}
    const live=p.market?.find(v=>v.id===source.id)
    for(const snapshot of source.packs){
      if(!groups.has(snapshot.size)&&!snapshot.additional)continue
      const verified=live?.state==='verified'&&live.packs?.find(v=>v.size===snapshot.size)
      const state=verified?'verified':online?'unread':'snapshot'
      add(line(r,snapshot.size,verified||snapshot,state,live?.date||directory.checked,today,{
        sourceId:source.id,...(verified&&live?.reused===true?{reused:true}:{}),
        additional:snapshot.additional,code:source.code,terms:source.terms,
        note:state==='unread'?(live?.note||'本轮未匹配到该规格，请打开来源复核。'):source.remark,
        history:state==='unread'&&snapshot.price?{price:snapshot.price,checked:directory.checked}:undefined
      }))
    }
  }
  const summaries=[]
  for(const [size,entries] of groups){
    if(!entries.length)continue
    const comparison=compareGroup(entries,today)
    const ranked=entries.sort((a,b)=>Number(isUnavailable(a.stock))-Number(isUnavailable(b.stock))||(a.price??Infinity)-(b.price??Infinity))
    for(const row of ranked){
      if(row.price!=null&&comparison.count&&row.state===comparison.source&&row.day===comparison.day&&!isUnavailable(row.stock)){
        row.delta=(fen(row.price)-fen(comparison.best))/100
      }
    }
    summaries.push({size,entries:ranked,comparison,requested:!!filters.order&&ranked.some(o=>o.code===filters.order)})
    offers.push(...ranked)
  }
  if(filters.order)summaries.sort((a,b)=>Number(b.requested)-Number(a.requested))
  const fallback=!offers.length&&!warning?routes.filter(r=>!r.sku&&r.type!=='厂家列名'&&r.type!=='供应商目录').map(dealerRow):[]
  return {brand:p.brand,sku:p.sku,name:p.name,online,legacy,authorization:authorization(p.brand),groups:summaries,offers,agents:[...agents,...fallback],warning,filtered,checked:china.checked,filters}
}

export const columns=['品牌','货号','产品','规格','国内渠道','渠道依据','地区','规格订货号','联络类型','联系方式','商品或名录链接','购买或咨询入口','人民币标价','同组最低标价','比最低高（元）','同规格标价差（元）','活动价（CNY）','活动截止','活动条件','报价状态','库存（页面）','交期（页面）','资料状态','采集日或时间','历史人民币参考价','历史日期','限制与备注','联系来源','品牌转询','转询出处','币种依据','企业公开联络（非品牌专线）','企业联络出处','原厂渠道授权核验入口']
export const modeText=(state,reused=false)=>state==='verified'&&reused?'复用上次核对':({snapshot:'历史快照',verified:'本轮核对',unread:'本轮未核实',enquiry:'联系确认'})[state]||'联系确认'
export const agentLink=a=>a.shop||(a.type==='厂家列名'?'':a.url)
export function buyExport(books){
  return [columns,...books.flatMap(b=>{
    const product=[b.brand,b.sku,b.name]
    const list=b.groups.flatMap(g=>g.entries.map(o=>[...product,o.size,o.company,o.type,o.coverage,o.code||b.sku,o.via,o.contact,o.url,o.shop||o.url,
      o.price,o.delta==null?'':g.comparison.best,o.delta,g.comparison.count>1&&o.delta!=null?g.comparison.spread:'',o.promo,o.undated?'未注明，另核':o.until,o.condition,
      priceText(o),stockText(o.stock),leadText(o.lead),modeText(o.state,o.reused),o.date,o.history?.price,o.history?.checked,
      [o.note,'税费与运费另核，库存及交付须向供方确认。'].filter(Boolean).join(' '),o.contactUrl,'','',o.terms,o.business?.contact,o.business?.url,b.authorization]))
    const agents=[...b.warning?[dealerRow(b.warning)]:[],...b.agents].map(r=>[
      ...product,'规格待核',r.company,r.type,r.coverage,'',r.via,r.contact,r.url,r.type==='地区限制'?'':agentLink(r),
      '','','','','','','','待询价','待确认','待确认',r.type==='地区限制'?'地区限制':'名录线索',b.checked,'','',r.scope,r.contactUrl,r.office?.contact,r.office?.url,'',r.business?.contact,r.business?.url,b.authorization])
    return [...list,...agents]
  })]
}
// A short receipt for the model and the conversation card. A card restores
// links and contacts from the signed-off local records, never model markup.
export function compactMarket(book){
  return {
    cny:book.groups.map(g=>({size:g.size,best:g.comparison.best,count:g.comparison.count,
      ...(g.comparison.count>1?{difference:g.comparison.spread}:{}),promo:g.comparison.deal,
      entries:g.entries.map(r=>({id:r.sourceId,seller:r.company,state:r.state,cny:r.price,displayNoCurrency:r.display,
        ...(r.locked?{login:true}:{}),...(r.reused?{reused:true}:{}),stock:r.stock,lead:r.lead,url:r.url,contact:r.via+' '+r.contact,at:r.date}))})),
    authorization:book.authorization,restricted:book.warning?.scope,dealers:book.agents.length,
    sample:book.agents.slice(0,2).map(r=>[r.company,r.type,r.coverage,r.via+' '+r.contact,r.shop||r.url]),
    note:'仅同品牌货号同包装的公开人民币标价可比。活动、含税到货价和库存交付待确认。名录或平台不代表现货。连续多个 9 可能是库存占位。'
  }
}

// Restore only rows registered with the installed package, regardless of the
// links in a saved chat. Old or changed rows are left out of current comparisons.
export function receiptProduct(record,product,china){
  if(product.sku!==record?.sku||product.brand!==record.brand||record.url!==product.url)return null
  const groups=record.domestic?.cny
  if(!Array.isArray(groups)||groups.length>18||!record.current)return null
  const dateOK=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\dT/.test(d)&&d.length<=35&&Number.isFinite(Date.parse(d))
  const text=t=>typeof t==='string'&&t.length<=72&&!/[<>]|https?:/i.test(t)?t:undefined
  const seen=record.current
  const current={state:seen.state==='verified'&&dateOK(seen.date)&&valid(seen.price)?'verified':'failed',
    ...(seen.reused===true?{reused:true}:{}),price:valid(seen.price)?seen.price:undefined,stock:text(seen.stock),date:dateOK(seen.date)?seen.date:undefined,
    promo:valid(seen.promo)?seen.promo:undefined,undated:product.sku==='FTIP620-10bxs'&&seen.undated===true,until:text(seen.until),condition:text(seen.condition)}
  const market=[]
  for(const d of marketPages(product,china)){
    let date
    const packs=[]
    for(const pack of d.packs){
      const entries=groups.find(r=>r?.size===pack.size)?.entries
      if(!Array.isArray(entries)||entries.length>16)continue
      const e=entries.find(o=>o?.id===d.id&&o.seller===d.channel.company&&o.url===d.url)
      if(e?.state!=='verified'||!dateOK(e.at))continue
      date=e.at
      packs.push({size:pack.size,...(e.reused===true?{reused:true}:{}),stock:text(e.stock),lead:text(e.lead),locked:e.login===true,price:valid(e.cny)?e.cny:undefined,
        display:valid(e.displayNoCurrency)?e.displayNoCurrency:undefined})
    }
    market.push({id:d.id,state:packs.length?'verified':'failed',date,packs})
  }
  return {...product,current,market}
}
