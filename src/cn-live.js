import {checkPage,pageText,tipFor} from './prices.js'
import {clean} from './core.js'
const hosts=new Set(['minisite.promega.com.cn','www.selleck.cn','www.lifesbiology.com','baoxinbio.com.cn','www.amyjet.com','spl.simplab.cn','mall.beyotime.com'])
const decimal=String.raw`((?:\d{1,3}(?:,\d{3})+|\d{1,8})(?:\.\d{1,2})?)(?![\d,.])`
const cash=s=>Number(s?.replaceAll(',',''))
const valid=n=>Number.isFinite(n)&&n>0&&n<1e8
const compact=s=>clean(s).replace(/\s+/g,'').toLowerCase().replaceAll('μ','u')
const fail=()=>({state:'partial',note:'未能同时核实商家、品牌、完整货号与包装，或页面已更新。'})
const labels={
  '23225':['1l','赛默飞(thermofisher)'], '23235':['500ml','赛默飞(thermofisher)'],
  '23246':['300testtubeassays','赛默飞(thermofisher)'], A22066:['1kit','英潍捷基(invitrogen)'],G7570:['10ml','普洛麦格(promega)']
}
function mall(source,s){
  const a=labels[source.sku]
  if(!a||!s.includes(clean(source.channel.company)+' 收藏店铺'))return
  // Read the visible detail view only. Hidden cart attributes and the search
  // list may have different price, status or seller. Never inspect those.
  const match=s.match(/价格:\s*(登录可见|[¥￥]\s*[\d,.]+)\s+货号:\s*([A-Za-z0-9-]+)\s+CAS号:\s*选择规格:\s*([^:]{1,42}?)\s+品牌:([^\s]{2,48})\s+(?:说明书下载\s+){0,2}区域:\s*(\S{1,20})\s+货期:\s*(现货|预订|缺货|一周|(?:\d{1,3}(?:[-~至]\d{1,3})?)(?:工作日|天|周|个月)(?:内)?)\s+库存:\s*(\d{1,7}|缺货|无货|现货|售罄|登录可见)(?=\s|$)/)
  if(!match||match[2]!==source.sku||compact(match[3])!==a[0]||compact(match[4])!==a[1]||match[5]!==source.channel.coverage)return
  const amount=match[1].match(new RegExp('^¥\\s*'+decimal+'$'))
  const locked=match[1]==='登录可见'
  if(!locked&&!valid(cash(amount?.[1])))return
  return {locked,...(!locked?{price:cash(amount[1])}:{}),lead:match[6],stock:match[7]}
}
export function inspectSource(source,html){
  // No text from the original page is sent to a model. Only amounts,
  // identifiers and a small vocabulary of availability can leave the parser.
  const raw=html.slice(0,2400000).replace(/<!--[\s\S]*?-->/g,' ').replace(/<(?:script|style|template|noscript|svg)\b[^>]*>[\s\S]*?<\/(?:script|style|template|noscript|svg)\s*>/ig,' ')
  const s=pageText(raw)
  if(!s||/商品可能已被商家删除|该商品已下架|此产品已下架|此产品已停产|该产品已停产|产品已停止销售|此商品已下架/.test(s))return fail()
  const rows=[...raw.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/ig)].filter(m=>m[1].length<=18000).map(m=>pageText(m[1]))
  const only=regex=>{
    const matches=rows.map(x=>x.match(regex)).filter(Boolean)
    return matches.length===1?matches[0]:null
  }
  const packs=[]
  const add=(i,item)=>{
    if(!source.packs[i]||!item||item.price!=null&&!valid(item.price)||item.display!=null&&!valid(item.display))return
    packs.push({size:source.packs[i].size,...item})
  }
  const {site,sku}=source
  if(site==='baoxin'&&['23225','23227'].includes(sku)&&/货号:\s*23227\/23225 品牌:\s*ThermoFisher/i.test(s)&&/SKU 包装规格 单位 目录价/.test(s)&&s.includes('宝信生物科技(新疆)有限公司')){
    const size=sku==='23227'?'500 mL':'1 L'
    const m=only(new RegExp('^'+sku+'\\s+'+size.replace(' ','\\s*')+'\\s+盒\\s+¥\\s*'+decimal+'\\s+请登录\\s+请登录(?:\\s|$)','i'))
    if(m&&source.packs[0]?.size===size)add(0,{price:cash(m[1]),stock:'登录可见'})
  }else if(site==='simplab'&&/赛默飞|Thermo/i.test(s)&&s.includes('北京赛谱乐仪器有限公司')&&/产品代码 品名 规格 报价/.test(s)){
    const tip=tipFor(sku,source.packs[0])
    if(!tip)return fail()
    const m=only(new RegExp('^'+sku+' (?:盒装管嘴\\(无菌,带滤芯(?:,CE认证)?\\) )?FT\\s+(\\d+)\\s*([uμm]l)\\s*\\(?(\\d+)[x×](\\d+)支/盒\\)?\\s*¥\\s*'+decimal+'$','i'))
    if(m&&compact(m[1]+m[2])===tip.sellerSize&&m[3]+'x'+m[4]===tip.caseSize)add(0,{price:cash(m[5])})
  }else if(site==='amy'&&sku==='60004-1-Ig'&&s.includes('艾美捷')){
    const m=s.match(/供应商\s+Proteintech\s+产品货号\s+60004-1-Ig\s+产品报价\s+([^]{1,140}?)\s+产品说明书/i)
    if(m)for(const [i,pack] of source.packs.entries()){
      const items=[...m[1].matchAll(new RegExp('(?:^|\\s)¥\\s*'+decimal+'\\s*/\\s*([0-9]+)\\s*[uμ]l(?=\\s|$)','ig'))].filter(t=>t[2]+'ul'===compact(pack.size))
      if(items.length===1)add(i,{price:cash(items[0][1])})
    }
  }else if(site==='life'&&s.includes('无锡莱弗思生物实验器材有限公司')){
    const m=s.match(new RegExp('市场价:\\s*'+decimal+'\\s+VIP售价:\\s*¥\\s*'+decimal+'\\s+型号:\\s*品牌:Merck-Sigma\\s+货号:([A-Za-z0-9-]+)\\s+规格:\\s*(\\w+)\\s+存储条件:\\s*供货时间:\\s*(现货|无货|缺货|暂缺|预订|\\d{1,3}(?:-\\d{1,3})?(?:天|周)(?:内)?)(?=\\s|$)','i'))
    if(m&&m[3].toUpperCase()===source.code&&compact(m[4])===compact(source.packs[0].size)&&
       (sku==='P8340'&&s.includes('Protease Inhibitor Cocktail')||sku==='PHR1004'&&s.includes('Ibuprofen Pharmaceutical Secondary Standard'))){
       const state=m[5]
       add(0,{price:cash(m[1]),...(/\d/.test(state)?{lead:state}:{stock:state})})
    }
  }else if(site==='promega'&&sku==='G7570'&&/产品名称 规格 目录号 目录价 促销价/.test(s)&&/G7570 组分名称.{1,155}Buffer 1 × 10ml G756A/i.test(s)){
    const m=only(new RegExp('^CellTiter-Glo\\s*®? Luminescent Cell Viability Assay 100 assays\\(96孔板\\) G7570 '+decimal+'$','i'))
    if(m)add(0,{price:cash(m[1])})
  }else if(site==='selleck'&&['S3017','S4506'].includes(sku)&&s.includes('目录号:'+sku+' ')&&s.includes('规格 价格 库存 购买数量')){
    for(const [i,pack] of source.packs.entries()){
      const m=only(new RegExp('^'+compact(pack.size)+' (¥|CNY |人民币 )?'+decimal+' (现货|缺货|无货|预订|暂无库存)(?:\\s+0 1 2(?:\\s|$)|$)','i'))
      if(m)add(i,{[m[1]?'price':'display']:cash(m[2]),stock:m[3]})
    }
  }else if(['zhuoyi','weijia','bylc'].includes(site)){
    add(0,mall(source,s))
  }
  return packs.length?{state:'verified',packs}:fail()
}
export function domesticPage(source,signal,request=fetch,pages){
  return checkPage(source.url,signal,request,hosts,html=>inspectSource(source,html),true,source.site==='simplab'?8500:5500,pages)
}
