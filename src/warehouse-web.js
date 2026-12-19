import { get } from 'node:https'
import { lookup } from 'node:dns/promises'
import { isIPv4 } from 'node:net'
import { bounded,fold,publicLink,safeLead,safeRow,matchTerm,goodText,brandName,moneyOK,privateOrRisk,skuLike,families } from './warehouse-data.js'
import { visible,rawText } from './warehouse-pages.js'

// Web search may use a paid model turn. The actual reads never use a model.
// Resolve and pin one public address to the TLS connection (SNI and certificate
// validation still refer to the DNS name). No private destinations or redirects.
export function publicV4(ip){
  if(!isIPv4(ip))return false
  const [a,b,c]=ip.split('.').map(Number)
  return a>0&&a<224&&a!==10&&a!==127&&!(a===100&&b>=64&&b<=127)&&!(a===169&&b===254)&&
    !(a===172&&b>=16&&b<=31)&&!(a===192&&(b===168||b===0||b===88&&c===99))&&
    !(a===198&&(b===18||b===19||b===51&&c===100))&&!(a===203&&b===0&&c===113)
}
export function productLink(raw){
  const link=publicLink(raw)
  if(!link)return ''
  const u=new URL(link),p=u.pathname
  if(/(?:^|\.)(?:abcam|cellsignal|ptglab|ptgcn)\.(?:com|cn)$/i.test(u.hostname))return ''
  if(/(?:^|\.)((?:google|bing|baidu|weixin|qq|github|youtube|zhihu|taobao|weibo|bilibili|facebook|wikipedia|ncbi\.nlm\.nih|researchgate)\.[a-z.]+|github\.io|gov\.cn|edu\.cn)$/i.test(u.hostname)||/\.(?:png|svg|gif|jpg|webp|zip|exe|pdf|xls[x]?|doc[x]?)$/i.test(p))return ''
  if(/(?:^|[./_-])(?:news|article|share|blog|wiki|auth|oauth|search|login|update|edit|insert|remove|logout|redirect|debug|config|admin|logout|order-now|api|pay|cart|buy|submit|download|track|account|token|send|delete|add)(?:[./_-]|$)/i.test(p))return ''
  if(/%(?:25|2f|5c|2e|3f|23|00)/i.test(p)||p.includes('//'))return ''
  const allowed=/\/(?:[^/]*(?:product|catalog|reagent|shopproduct|goods|item|detail|supplyinfo|supply|chemical|commodity|antibod|sku|inhibitor|shop)[^/]*|p[-_/]?\d+)(?:\/|$)/i.test(p)
  if(!allowed&&!/^\/[\w-]{2,150}\.s?html?$/i.test(p))return ''
  if([...u.searchParams].some(([k,v])=>!/^(?:id|productid|p|sku|goodsno|code|itemid|entryid|skuid|catalogNumber)$/i.test(k)||!/^[a-z0-9_-]{1,76}$/i.test(v)))return ''
  return link
}
export async function readPublic(raw,signal){
  const url=productLink(raw)
  if(!url)throw Error('unsupported page')
  signal.throwIfAborted()
  const {hostname}=new URL(url)
  const addresses=await lookup(hostname,{all:true,family:4})
  if(!addresses.length||addresses.some(a=>!publicV4(a.address)))throw Error('nonpublic origin')
  const address=addresses[0].address
  signal.throwIfAborted()
  return new Promise((resolve,reject)=>{
    const req=get(url,{signal,agent:false,family:4,rejectUnauthorized:true,servername:hostname,
      lookup:(name,opts,cb)=>{
        if(name!==hostname)return cb(Error('unexpected origin'))
        if(opts.all)return cb(null,[{address,family:4}])
        cb(null,address,4)
      },
      headers:{accept:'text/html,application/xhtml+xml','accept-language':'zh-CN,zh;q=0.9','user-agent':'ReagentWarehouse/0.4 (public product research)'}},
      res=>{
        const type=res.headers['content-type']||''
        const max=1500000
        if(res.statusCode!==200||!/^text\/html\b|^application\/xhtml\+xml\b/i.test(type)||Number(res.headers['content-length'])>max||res.headers['content-encoding']&&!/^identity$/i.test(res.headers['content-encoding'])){
          res.destroy();reject(Error('no public detail'));return
        }
        const chunks=[]
        let bytes=0
        res.on('error',reject)
        res.on('aborted',()=>reject(Error('incomplete page')))
        res.on('data',c=>{bytes+=c.length;if(bytes>max){res.destroy();reject(Error('too large'))}else chunks.push(c)})
        res.on('end',()=>{
          const buf=Buffer.concat(chunks)
          const gb=/charset\s*=\s*["']?gb/i.test(type+' '+buf.toString('ascii',0,560))
          resolve(new TextDecoder(gb?'gb18030':'utf-8').decode(buf))
        })
      })
    req.once('error',reject)
  })
}
function includesTerm(text,spec){
  const hay=fold(text),q=fold(spec.term)
  if(!hay||!q)return false
  if(skuLike(q)){
    if(!hay.split(/[^a-z\d_.+-]+/).includes(q)&&!hay.split(/[^a-z\d_-]+/).includes(q)&&!new RegExp('(?:^|[^a-z0-9_-])'+q.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&')+'(?![a-z0-9_-])').test(hay))return false
  }else if(!hay.includes(q)&&!q.split(/\s+/).every(part=>hay.includes(part)))return false
  const aliases=Object.hasOwn(families,spec.brand)?families[spec.brand]:[]
  return !spec.brand||[spec.brand,...aliases].some(b=>hay.includes(fold(b)))
}
function lead(x,spec){
  if(!x||!publicLink(x.url))return
  const title=bounded(x.title,132).replaceAll('|','·')
  const clue=bounded(x.snippet||x.summary,166)
  const info=title+' '+clue
  if(!goodText(title)||privateOrRisk(info)||!includesTerm(info,spec))return
  if(!/货号|购买|价格|规格|产品|商城|供应|试剂|经销|报价|询价|代理|抗体|库存|包装|￥|¥|元\/|厂家|现货|试剂盒|CNY|中国|销售|公司/i.test(info))return
  return safeLead({title,url:x.url})
}
function co(s){
  const c=bounded(s,92)
  return /^(?:[\u4e00-\u9fffA-Za-z0-9 ·()\-]{2,73})(?:有限公司|研究院|经销部|经营部|服务中心)$/.test(c)?c:''
}
function parsePrice(input){
  if(typeof input==='number')return moneyOK(input)?input:undefined
  if(typeof input!=='string'||!/^(?:[1-9]\d{0,2}(?:,\d{3})+|\d{1,8})(?:\.\d{1,2})?$/.test(input))return
  const n=Number(input.replaceAll(',',''));return moneyOK(n)?n:undefined
}
const eligible=(r,spec)=>r&&matchTerm(r,spec)>=60&&/^[\da-zA-Z][a-zA-Z\d._/-]{1,74}$/.test(r.sku)&&/\d/.test(r.size)&&!/[¥￥]|起售|以上|登录|面议|议价|询价/.test(r.size)
const textProp=x=>typeof x==='string'?x:typeof x?.name==='string'?x.name:''
function structured(html,s){
  // JSON-LD is a discovery hint only: each relevant value, including the
  // unconditional price and pack, must also appear in the visible text.
  const candidates=[]
  for(const a of [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)].slice(0,8)){
    if(a[1].length>60000)continue
    try{
      const p=JSON.parse(a[1])
      const nodes=Array.isArray(p)?p:Array.isArray(p?.['@graph'])?p['@graph']:[p]
      for(const node of nodes)if(node?.['@type']==='Product')candidates.push(node)
    }catch{}
  }
  if(candidates.length!==1)return
  const p=candidates[0],o=Array.isArray(p.offers)?(p.offers.length===1?p.offers[0]:null):p.offers
  if(!o||o['@type']!=='Offer'||o.priceCurrency!=='CNY'||o.priceSpecification||o.eligibleQuantity||o.priceValidUntil||o.validThrough)return
  const price=parsePrice(o.price),company=co(textProp(o.seller)),name=bounded(p.name,168),brand=bounded(textProp(p.brand),72),sku=bounded(String(p.sku??''),76)
  const size=bounded(textProp(p.size),82)
  if(!price||!company||[name,sku,brand,size,company].some(v=>!v||!s.includes(v)))return
  const prices=[...s.matchAll(/(?:¥\s*|人民币\s*|CNY\s*)([\d,.]+)(?![\d.,])/gi)]
  if(prices.length!==1||parsePrice(prices[0][1])!==price||/会员价|满减|起售|协议价|促销|登录后|价格区间|优惠价|折后|原价|活动价|议价|面议|仅供参考|\d\s*[-~至]\s*¥?\s*\d+\s*元/.test(s))return
  const near=s.slice(Math.max(prices[0].index-240,0),prices[0].index+240)
  if(!near.includes(size)||!near.includes(sku))return
  const stock=/OutOfStock|Discontinued|SoldOut/.test(o.availability||'')?'缺货':near.match(/库存:\s*(现货|缺货|无货|暂无库存|无库存|暂缺|停止供应|已停产|已下架|暂时缺货|预订|售罄|有货|\d{1,6})(?:\s|$)/)?.[1]
  const lead=near.match(/(?:货期|交期|供货周期):\s*(\d{1,2}(?:[-~至]\d{1,2})?(?:工作日|天|周))(?:\s|$)/)?.[1]
  return {name,sku,brand:brandName(brand),size,price,company,stock,lead}
}
function instrument(h,s){
  if(!/仪器信息网/.test(s))return
  const name=rawText(h.match(/<h1\b[^>]*id="reagentName"[^>]*>([\s\S]{1,220}?)<\/h1>/i)?.[1]||'')
  if(!name)return
  const seller=s.slice(0,600).match(/(?:第\s*\d+\s*年|非会员|会员)\s+(\S{4,72}?(?:公司|经营部))\s+认证:/)?.[1]
  const company=co(seller)
  const i=s.indexOf(name+' 价格:')
  if(!company||i<0)return
  const m=s.slice(i+name.length,i+name.length+260).match(/^ 价格: ¥\s*([\d,.]+) 品牌:\s*(.{0,60}?)\s*供货周期:\s*(现货|面议|[0-9-]{1,7}(?:工作日|天|周|个月)) 货号:\s*([A-Za-z\d._-]{1,64}) 型号:\s*([^\s]{1,48})(?:\s+(400[-\d]{7,13}))?\s/)
  if(!m||!parsePrice(m[1]))return
  const note=s.slice(i,i+960)
  const brand=m[2]||note.match(/产\s*地:\s*([A-Za-z0-9-]{2,27})\s+产品货号:/)?.[1]
  if(!brand||!m[2]&&(!name.includes(brand)||!Object.hasOwn(families,brandName(brand))))return
  const found=note.match(/产品货号:\s*(\S+)\s+产品规格:\s*(\S+)/)
  if(!found||fold(found[1])!==fold(m[4])||fold(found[2])!==fold(m[5]))return
  return {company,name:name.replace(/\|.*$/,'').trim(),price:parsePrice(m[1]),sku:m[4],size:m[5],brand:brandName(brand),contact:m[6],via:'平台转接',lead:m[3]==='面议'?undefined:m[3]}
}
function amy(h,s){
  const title=rawText(h.match(/<h1\b[^>]*>([\s\S]{1,240}?)<\/h1>/i)?.[1]||'')
  if(!title||!s.includes('艾美捷'))return []
  const m=s.match(/供应商\s+(.{1,62}?)\s+产品货号\s+([A-Za-z\d._-]{1,64})\s+产品报价\s+(.{1,180}?)\s+产品说明书/)
  if(!m||!/^(?:¥\s*[\d,.]+\/\d+(?:\.\d+)?\s*(?:[unmμk]?g|[unmμ]?l|kit|tests?|t)\s*)+$/i.test(m[3]))return []
  return [...m[3].matchAll(/¥\s*([\d,.]+)\/(\d+(?:\.\d+)?\s*(?:[unmμk]?g|[unmμ]?l|kit|tests?|t))/ig)].map(x=>({
    name:title,brand:brandName(m[1]),sku:m[2],company:'武汉艾美捷科技有限公司',price:parsePrice(x[1]),size:x[2],contact:'400-6800-868 · sales@amyjet.com'
  })).filter(x=>x.price)
}
export function parsedOffers(url,html,spec,date=new Date().toISOString()){
  url=productLink(url)
  if(!url||typeof html!=='string'||html.length>1500000)return []
  const h=visible(html),s=rawText(h),domain=new URL(url).hostname
  if(!s||/(?:商品|产品)已(?:下架|停产)|价格登录可见|登录后查看价格|请完成安全验证/.test(s))return []
  const items=domain==='www.amyjet.com'?amy(h,s):domain==='www.instrument.com.cn'?[instrument(h,s)]:[structured(html,s)]
  return items.filter(Boolean).map(r=>safeRow({...r,provider:'web',state:'verified',type:'公开商品页',basis:'商家公开价',date,url})).filter(r=>eligible(r,spec))
}
export function searchLinks(list,spec){
  const links=[],seen=new Set()
  for(const x of (Array.isArray(list)?list:[]).slice(0,10)){
    const l=lead(x,spec)
    if(l&&!seen.has(l.url)){links.push(l);seen.add(l.url)}
  }
  return links.slice(0,8)
}
export const timeout=(task,signal)=>new Promise((resolve,reject)=>{
  if(signal.aborted){reject(signal.reason);return}
  const stop=()=>reject(signal.reason)
  signal.addEventListener('abort',stop,{once:true})
  Promise.resolve().then(task).then(resolve,reject).finally(()=>signal.removeEventListener('abort',stop))
})
export async function extend(spec,web,signal){
  if(!web?.search)return {status:'unavailable',links:[],calls:0}
  let calls=0
  try{
    const deadline=AbortSignal.any([signal,AbortSignal.timeout(16000)])
    if(web.ready&&!await timeout(()=>web.ready(),deadline))return {status:'unavailable',links:[],calls}
    deadline.throwIfAborted()
    const query='"'+spec.term.replace(/["“”]/g,'')+'" '+(spec.brand||'')+' 中国 试剂 购买 货号 规格 人民币 报价 现货 供应商'
    calls++
    const r=await timeout(()=>web.search({query,maxResults:8},deadline),deadline)
    return {status:'done',calls,links:searchLinks(r?.sources,spec)}
  }catch{return {status:'failed',links:[],calls}}
}
export async function readOffer(link,spec,signal,read=readPublic){
  if(!productLink(link))return []
  const deadline=AbortSignal.any([signal,AbortSignal.timeout(4800)])
  try{
    const html=await timeout(()=>read(link,deadline),deadline)
    return parsedOffers(link,html,spec)
  }catch{return []}
}
