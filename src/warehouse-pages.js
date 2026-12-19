import { checkPage,pageText } from './prices.js'
import { brandName,bounded,fold,packKey,goodText,matchTerm,publicLink,safeRow,safeLead,privateOrRisk,moneyOK,skuLike } from './warehouse-data.js'
import commercial from './commercial.json' with {type:'json'}

// Public user-facing search forms only. No cookies, access tokens, checkout,
// redirects, invisible cart attributes, embedded inventory APIs or login prices.
const by='www.beyotime.com',life='www.lifesbiology.com',mall='mall.beyotime.com',tf='www.thermofisher.cn'
const labels={beyo:'碧云天官网',life:'莱弗思',mall:'碧云商城',thermo:'赛默飞中国',abiop:'ABIOP 选型资料',web:'DSH 网页搜索',instrument:'仪器信息网',amy:'艾美捷'}
export const providerName=id=>Object.hasOwn(labels,id)?labels[id]:'公开商品页'
const hosts=new Set([by,'www2.beyotime.com',mall,tf,life,'abiop.com','www.instrument.com.cn','www.amyjet.com'])
const urlFor=(provider,q,mirror=false)=>{
  const term=encodeURIComponent(q)
  if(provider==='beyo')return 'https://'+(mirror?'www2.beyotime.com':by)+'/goods.do?method=search&q='+term
  if(provider==='life')return 'https://'+life+'/product.php?key='+term
  if(provider==='mall')return 'https://'+mall+'/portal.do?method=search_goods_list&keywords='+term
  if(provider==='abiop')return 'https://abiop.com/search/?cat=&kw='+term
  if(provider==='thermo'&&/^[A-Z0-9-]{3,25}$/i.test(q))return 'https://'+tf+'/order/catalog/product/cn/zh/'+term.toUpperCase()
  return ''
}
export const launchLinks=q=>['life','mall','beyo','abiop'].map(id=>({title:providerName(id),url:publicLink(urlFor(id,q))})).filter(x=>x.url)
const money='((?:\\d{1,3}(?:,\\d{3})+|\\d{1,8})(?:\\.\\d{1,2})?)'
const asNumber=s=>{const x=Number(s?.replaceAll(',',''));return moneyOK(x)?x:undefined}
const esc=s=>s.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&')
const rawText=s=>pageText(s).replace(/&amp;/g,'&').replace(/&(?:trade|reg|#8482|#174);/gi,'').replace(/&(quot|#34);/gi,'"').replace(/&#39;/gi,"'").replace(/\s+/g,' ').trim()
const visible=html=>html.slice(0,2400000).replace(/<!--[\s\S]*?-->/g,' ').replace(/<(script|style|template|noscript|svg|head|del|s)\b[^>]*>[\s\S]*?<\/\1\s*>/ig,' ')
  .replace(/<(?:input|meta|link)\b[^>]*>/ig,' ').replace(/<(div|a|p|span|td|tr|li|section|i|b|em|strong)\b[^>]{0,640}(?:\bhidden(?:\s|=)|display\s*:\s*none|visibility\s*:\s*hidden|aria-hidden=['"]true)[^>]*>[\s\S]*?<\/\1\s*>/ig,' ')
const suspended=s=>/商品可能已被商家删除|(?:此|该)?(?:产品|商品)已(?:下架|停产|停止销售)|已停止供应|访问验证|请完成安全验证|不再提供此商品/.test(s)
const available='现货|无货|缺货|暂缺|停止供应|停产|暂时缺货|已下架|已停产|已售完|预订|售罄|暂无库存|库存充足|有货|无库存|在途|登录可见|少量|\\d{1,7}|(?:约)?\\d{1,3}(?:[-~至]\\d{1,3})?(?:个?工作日|天|周|个月)(?:内)?|一周|二周|两周'
const pickStatus=s=>s&&new RegExp('^(?:'+available+')$').test(s)?(/天|周|月|工作日/.test(s)?{lead:s}:{stock:s}):{}
const isSize=s=>s&&s.length<=80&&/\d|kit|瓶|盒|支|套|管/i.test(s)&&!/[¥$]|待询|单价|促销|会员价|包装见|规格未/.test(s)
const cleanMatch=(r,spec)=>safeRow(r)&&isSize(r.size)&&(typeof spec?.antibodyMatch==='function'?spec.antibodyMatch(r):matchTerm(r,spec)>0)
const beyoSeller={company:'上海碧云天生物技术股份有限公司',contact:commercial.phones.Beyotime.contact,contactUrl:commercial.phones.Beyotime.url,type:'原厂官网'}
const lifeSeller={...commercial.sellers.life,contact:'400-052-8808 · Marketing@lifesbiology.com'}
const mallService={contact:commercial.sellers.zhuoyi.contact,via:'平台客服',type:'商城卖家'}
export function listing(provider,html,spec,url,date=new Date().toISOString()){
  const h=visible(html),s=rawText(h),rows=[],links=[]
  const add=r=>{const row={provider,url,date,state:'listed',...r,brand:brandName(r.brand)};if(cleanMatch(row,spec))rows.push(row)}
  if(provider==='beyo'){
    if(!/查询结果|匹配查询条件|产品编号\s+产品名称/.test(s)||!/碧云天|Beyotime/i.test(s))return {ok:false,rows,links}
    for(const m of h.matchAll(/<tr\b([^>]{0,640}\bsearchproduct\b[^>]*)>([\s\S]*?)<\/tr\s*>/ig)){
      if(m[2].length>17000||!/\bbrand_beyotime\b/i.test(m[1]))continue
      const cells=[...m[2].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td\s*>/ig)].map(x=>rawText(x[1]))
      if(cells.length!==5||!/^加入购物车$/.test(cells[4])||!isSize(cells[2]))continue
      const [sku,name,size,price]=cells
      if(!/^[a-zA-Z0-9][-\w.]{1,62}$/.test(sku)||!m[2].toLowerCase().includes('/product/'+sku.toLowerCase()+'.htm'))continue
      const amount=new RegExp('^'+money+'\\s*元$').exec(price)
      const val=asNumber(amount?.[1])
      const simple=val&&!/line-through|sku_promote|促销|优惠|会员|协议|登录|折后|最低|活动价|促\s*$/i.test(m[2])&&!/促$/.test(name)
      // The exact search table is the source of the price, not the detail URL.
      add({...beyoSeller,brand:'Beyotime',sku,name,size,...(simple?{state:'verified',price:val,basis:'官网标价'}:{})})
    }
  }else if(provider==='life'){
    if(!s.includes('莱弗思')||!/(?:prolist|没有找到|没有相关|暂无|全部品牌|购物流程|购物指南)/i.test(h))return {ok:false,rows,links}
    for(const a of h.matchAll(/<a\b[^>]*href=["']\/?productview\.php\?id=(\d{1,10})["'][^>]*>([\s\S]*?)<\/a\s*>/gi)){
      if(a[2].length>5300)continue
      const fields=[...a[2].matchAll(/<div\s+class=["']prolist[23]["'][^>]*>([\s\S]*?)<\/div\s*>/ig)].map(x=>rawText(x[1]))
      if(fields.length<4)continue
      const [name,code,b,pack]=fields
      if(!code.startsWith('货号:')||!b.startsWith('品牌:')||!pack.startsWith('规格:'))continue
      add({...lifeSeller,url:'https://'+life+'/productview.php?id='+a[1],name,sku:code.slice(3).trim(),brand:b.slice(3).trim(),size:pack.slice(3).trim()})
    }
  }else if(provider==='mall'){
    if(!/碧云商城/.test(s)||!/个商品|商品信息|没有找到|未找到|搜索结果|找不到|没有搜/.test(s))return {ok:false,rows,links}
    for(const part of h.split(/<div\s+class=["']goods-infomation-card["']\s*>/i).slice(1,61)){
      const block=part.slice(0,6200)
      const a=block.match(/href=["'](\/portal\.do\?method=to_goods_detail&skuid=[a-zA-Z\d._-]{1,72}&merchantCode=[a-zA-Z\d._-]{1,72})["']/i)
      if(!a)continue
      const line=rawText(block.split(/<div class="buy-shopcart/i)[0].slice(0,4300))
      const m=line.match(/(?:^|\s)(登录可见|¥\s*[\d,.]+|询价|面议)\s+(.{1,167}?)\s+货号:\s*(.{1,76}?)\s+规格:\s*(.{1,80}?)\s+品牌:\s*(.{1,72}?)\s+代理级别:\s*(厂家|独家代理|总代理|一级代理|二级代理|经销|代理|代理商|其他)\s+(.{2,90}?(?:公司|经营部|研究所|服务部|中心))(?=\s|$)/)
      if(!m)continue
      add({...mallService,company:m[7],type:'商城标注'+m[6],name:m[2],sku:m[3],size:m[4],brand:m[5],url:'https://'+mall+a[1],locked:m[1]==='登录可见'})
    }
  }else if(provider==='abiop'){
    if(!s.includes('ABIOP生物试剂网')||!s.includes('全站搜索'))return {ok:false,rows,links}
    // This is a reference index. It explicitly says it does not sell goods.
    for(const a of h.matchAll(/<article class="pro-card">([\s\S]*?)<\/article>/ig)){
      const id=a[1].match(/href="\/product\/p-(\d{1,10})\.html"/)?.[1]
      const m=rawText(a[1]).match(/^(.{2,120}?) 货号: ([^\s]{1,60}) 品牌: (.{1,50}?) (?:\d|询价|¥|货期|暂无)/)
      if(!id||!m)continue
      const row={name:m[1],sku:m[2],brand:brandName(m[3])}
      if(matchTerm(row,spec)<60)continue
      const link=safeLead({title:bounded(m[1]+' · '+m[2]+' · '+m[3]+'（选型资料）',132),url:'https://abiop.com/product/p-'+id+'.html'})
      if(link)links.push(link)
    }
  }
  return {ok:true,rows,links}
}

function detailLife(row,s){
  if(!s.includes('无锡莱弗思生物实验器材有限公司'))return
  const m=s.match(new RegExp('市场价:\\s*'+money+'\\s+VIP售价:\\s*¥\\s*'+money+'\\s+型号:\\s*.{0,55}?\\s*品牌:\\s*(.{1,74}?)\\s+货号:\\s*([^ ]{1,76})\\s+规格:\\s*(.{1,82}?)\\s+存储条件:\\s*.{0,66}?\\s*供货时间:\\s*([^ ]{0,24})\\s*(?=人气:|评论:|加入购物车)','i'))
  if(!m||!asNumber(m[1])||fold(brandName(m[3]))!==fold(row.brand)||fold(m[4])!==fold(row.sku)||packKey(m[5])!==packKey(row.size))return
  return {...row,...lifeSeller,price:asNumber(m[1]),basis:'商家市场价',state:'verified',...pickStatus(m[6])}
}
function detailMall(row,s){
  if(!s.includes('碧云商城')||!s.includes(bounded(row.company,92)+' 收藏店铺'))return
  // Only visible text. Specifications may be a group of selectable options.
  // Require the displayed SKU as well as one unambiguous pack label.
  const m=s.match(/价格:\s*(登录可见|[¥￥]\s*[\d,.]+|询价|面议)\s+货号:\s*(.{1,76}?)\s+CAS号:\s*[\d\-\s/]*选择规格:\s*(.{1,300}?)\s+品牌:\s*(.{1,72}?)\s+(?:说明书下载\s+){0,3}区域:\s*(.{1,25}?)\s+货期:\s*(.{1,19}?)\s+库存:\s*([^\s]{1,14})(?=\s|$)/)
  if(!m||fold(m[2])!==fold(row.sku)||fold(brandName(m[4]))!==fold(row.brand))return
  if(packKey(m[3])!==packKey(row.size)&&!new RegExp('(?:^|\\s)'+esc(bounded(row.size))+'(?=\\s|$)','i').test(m[3]))return
  const amount=m[1].match(new RegExp('^¥\\s*'+money+'$'))
  const price=asNumber(amount?.[1])
  const lead=new RegExp('^(?:'+available+')$').test(m[6])?m[6]:undefined
  const stock=/^(?:\d{1,7}|缺货|无货|现货|在途|售罄|登录可见|有货|暂无库存|无库存|暂缺|停止供应|已停产)$/.test(m[7])?m[7]:undefined
  return {...row,...mallService,type:row.type,coverage:m[5],state:'verified',locked:m[1]==='登录可见',price,lead,stock,...(price?{basis:'商城公开价'}:{})}
}
function thermoOffer(html,s,sku){
  const name=rawText(html.match(/<h1\b[^>]*>([\s\S]{1,390}?)<\/h1\s*>/i)?.[1]||'')
  if(!goodText(name)||!/(?:Thermo (?:Fisher|Scientific)|Invitrogen|Applied Biosystems|Gibco|赛默飞)/i.test(s))return
  const a=s.match(new RegExp('货号\\s*'+esc(sku)+'\\s+价格\\s*\\(CNY\\)\\s*'+money+'\\s+(.{1,132}?)\\s+添加至购物车(.{0,95})','i'))
  if(!a)return
  const unit='(?:\\d+(?:\\.\\d+)?\\s*(?:[munμk]?g|[munμ]?l|kit|盒|套|次|支|瓶|个|tests?|assays?|片))'
  // Only a selected quantity or the single quantity in the technical table.
  const selected=a[3].match(new RegExp('^\\s*数量:\\s*('+unit+')\\b','i'))
  const qty=[...s.matchAll(new RegExp('(?:^|\\s)数量\\s+('+unit+')(?=\\s)','ig'))].map(x=>x[1])
  const size=selected?.[1]||(qty.length===1?qty[0]:null)
  if(!size)return
  const regular=asNumber(a[1]),base={brand:'Thermo Fisher',company:'赛默飞中国',sku,name,size,contact:'400-820-8982',type:'原厂官网',basis:'官网标价',state:'verified'}
  if(regular&&/^Each$/i.test(a[2]))return {...base,price:regular}
  const sale=a[2].match(new RegExp('^(?:(飞享价|优惠价|网上优惠价|在线优惠价|线上优惠价|促销价)\\s+)?Ends:\\s*(\\d{1,2}-[A-Za-z]{3}-\\d{4})\\s*'+money+'\\s*共减\\s*'+money+'\\s+Each$','i'))
  if(!sale||!regular)return
  const price=asNumber(sale[3]),save=asNumber(sale[4]),dt=Date.parse(sale[2]+' UTC')
  if(price>regular&&Number.isFinite(dt)&&save&&Math.abs(regular+save-price)<.001)
    return {...base,price,promo:regular,condition:sale[1]||'优惠价',until:new Date(dt).toISOString().slice(0,10)}
}
function inspectDetail(row,html,date=new Date().toISOString()){
  const h=visible(html),s=rawText(h)
  if(!s||suspended(s))return
  const fresh={url:row.url,provider:row.provider,sku:row.sku,name:row.name,brand:row.brand,company:row.company,size:row.size,type:row.type,date}
  const result=row.provider==='life'?detailLife(fresh,s):row.provider==='mall'?detailMall(fresh,s):row.provider==='thermo'?thermoOffer(h,s,row.sku):null
  if(!result)return
  return safeRow({...result,provider:row.provider,url:row.url,date})
}
function correctPath(row){
  const link=publicLink(row.url)
  if(!link)return false
  const u=new URL(link)
  if(row.provider==='life')return u.hostname===life&&/^\/productview\.php\?id=\d{1,10}$/.test(u.pathname+u.search)
  if(row.provider==='mall')return u.hostname===mall&&/^\/portal\.do\?method=to_goods_detail&skuid=[\w.-]{1,72}&merchantCode=[\w.-]{1,72}$/.test(u.pathname+u.search)
  if(row.provider==='thermo')return link===urlFor('thermo',row.sku)
  return false
}
export function createPages(request=fetch){
  const memo=new Map()
  const load=(url,signal,reader,limit)=>checkPage(url,signal,request,hosts,reader,true,limit,memo)
  return {
    async search(id,spec,signal){
      const url=urlFor(id,spec.term)
      if(!url||!['beyo','life','mall','abiop'].includes(id))return {ok:false,rows:[],links:[]}
      const read=(link,ms)=>load(link,signal,h=>listing(id,h,spec,link),ms)
      let v=await read(url,id==='beyo'?5700:id==='life'?4900:5300)
      if(v.state==='failed'&&['life','mall'].includes(id)&&!signal.aborted){
        memo.delete(new URL(url).href)
        v=await read(url,3100)
      }
      if(!v.ok&&id==='beyo'&&!signal.aborted)v=await read(urlFor(id,spec.term,true),4300)
      return {ok:!!v.ok,rows:v.rows||[],links:v.links||[],note:v.note}
    },
    async item(row,signal){
      if(!correctPath(row))return
      const r=await load(row.url,signal,html=>({row:inspectDetail(row,html)}),row.provider==='thermo'?6400:4800)
      return r.row
    },
    async thermo(spec,signal){
      if(!skuLike(spec.term)||spec.brand&&spec.brand!=='Thermo Fisher')return
      const url=urlFor('thermo',spec.term)
      if(!url)return
      return this.item({url,provider:'thermo',sku:spec.term.toUpperCase()},signal)
    },
    get count(){return memo.size},
    clear(){memo.clear()}
  }
}
export {inspectDetail,visible,rawText}
