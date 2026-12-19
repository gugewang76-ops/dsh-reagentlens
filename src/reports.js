import {clean,restricted} from './core.js'
// Data from a regular DSH conversation is unverified. Keep it in a separate
// pass, never add it to the static directory or the checked-price cache.
const bases=['公开标价','条件优惠','协议价','区间价','待询']
export function sellerFields(offer){
  const out={}
  for(const k of ['seller','contact','stock','lead','basis']){
    const raw=offer[k]
    if(raw==null||raw==='')continue
    if(typeof raw!=='string'||raw.length>105||!clean(raw)||/[\n\r\t]|https?:|www\.|[<>]|(?:^|\D)1[3-9](?:[- ]?\d){9}(?!\d)/i.test(raw)||restricted(raw)){
      throw Error('请仅填写公开企业信息。使用企业座机、总机或业务邮箱，省略个人电话和链接。')
    }
    out[k]=clean(raw)
  }
  if(out.basis&&!bases.includes(out.basis))throw Error('报价类型应为'+bases.join('、'))
  return out
}
const part=s=>clean(s).toLowerCase().replace(/\s+/g,' ').replace(/[‐‑–—]/g,'-')
const known=s=>s&&!/^(?:unknown|na|n\/a|未指定|未知|待核|待确认|待询|无|不详|无货号|无规格|-|—)$/i.test(clean(s))
// Never use a directory contact as proof of stock, and never rank by a
// converted price, range, date-mixed, member, unavailable or promotion offer.
export function compareReports(offers){
  const pending=offers.map(o=>({...o})), m=new Map()
  for(const o of pending){
    delete o.difference;delete o.groupMin;delete o.n
    if(!known(o.brand)||!known(o.sku)||!known(o.size)||!known(o.seller)||!known(o.date)||o.region!=='CN'||o.currency!=='CNY'||o.basis!=='公开标价'||!Number.isFinite(o.price)||o.price<=0||o.price>=1e8||
      Math.abs(Math.round(o.price*100)-o.price*100)>0.00001||
      /^(?:0|无货|售罄|缺货|已下架|暂无库存)/.test(o.stock||'')||/换算|折算|优惠价|活动价|会员价|协议价|套餐价|区间价|满减|税后到货|预估/.test(o.note||''))continue
    const k=JSON.stringify([part(o.brand),part(o.sku),part(o.size).replace(/\s+/g,''),o.date])
    if(!m.has(k))m.set(k,[])
    m.get(k).push(o)
  }
  for(const group of m.values()){
    const bySeller=new Map()
    for(const o of group){
      const id=part(o.seller)
      bySeller.set(id,bySeller.has(id)?null:o)
    }
    const unique=[...bySeller.values()].filter(Boolean)
    if(unique.length<2||new Set(unique.map(o=>o.source)).size!==unique.length)continue
    const min=Math.min(...unique.map(o=>Math.round(o.price*100)))
    for(const r of unique){r.n=unique.length;r.groupMin=min/100;r.difference=(Math.round(r.price*100)-min)/100}
  }
  return pending
}
// A saved model turn may contain arbitrary strings. Linkify only known HTTPS
// commerce hosts and read-only product routes. The host never fetches these.
const commerce=new Map([
  ['www.thermofisher.cn',/^\/order\/catalog\/product\/(?:cn\/(?:zh|en)\/)?[a-z0-9.-]+$/i],
  ['www.sigmaaldrich.cn',/^\/CN\/(?:zh|en)\/product\/[a-z0-9-]+\/[a-z0-9_.-]+$/i],
  ['www.selleck.cn',/^\/products\/[\w.-]+\.html$/i],
  ['www.amyjet.com',/^\/products\/[\w.-]+\.shtml$/i],
  ['www.ptgcn.com',/^\/products\/[\w.-]+\.htm$/i],
  ['www.biomart.cn',/^\/infosupply\/\d+\.htm$/],
  ['minisite.promega.com.cn',/^\/content\/details\d+_\d+\.html$/],
  ['baoxinbio.com.cn',/^\/product\/\d+\.html(?:\?goods_id=\d+)?$/],
  ['www.lifesbiology.com',/^\/productview\.php\?id=\d+$/],
  ['www.cwbio.com',/^\/product\/detail\/id\/\d+$/]
])
export function publicSellerPage(value){
  try{
    if(typeof value!=='string'||value.length>700||/[\s\\@#%]|\.{2}/.test(value))return
    const u=new URL(value)
    if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&commerce.get(u.hostname)?.test(u.pathname+u.search))return u.href
  }catch{}
}
