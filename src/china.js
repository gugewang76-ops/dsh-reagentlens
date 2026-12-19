import commercial from './commercial.json' with {type:'json'}
import directory from './china.json' with {type:'json'}
import {clean,norm,restricted,search} from './core.js'
export const provinces='北京 上海 天津 重庆 河北 山西 内蒙古 辽宁 吉林 黑龙江 江苏 浙江 安徽 福建 江西 山东 河南 湖北 湖南 广东 广西 海南 四川 贵州 云南 西藏 陕西 甘肃 青海 宁夏 新疆'.split(' ')
export const typeOrder=['地区限制','国内商品页','品牌订购','品牌查代理','厂家列名','供应商目录','机构采购','询价平台']
export const contactNotes='官网列名不代表每个货号都有现货。下单前核实授权期限、销售主体、适用地区、含税到货价和储运条件。'
const aliases={Supelco:'Sigma-Aldrich'}
const brandWords=new Map([['sigma','Sigma-Aldrich'],['西格玛','Sigma-Aldrich'],['默克','Sigma-Aldrich'],['merck','Sigma-Aldrich'],['thermo','Thermo Fisher'],['赛默飞','Thermo Fisher'],['pierce','Thermo Fisher'],['gibco','Thermo Fisher'],['invitrogen','Thermo Fisher'],['promega','Promega'],['普洛麦格','Promega'],['武汉三鹰','Proteintech'],['三鹰','Proteintech'],['碧云天','Beyotime'],['cst','Cell Signaling Technology'],['novus','Novus Biologicals'],['rd','R&D Systems'],['r&d','R&D Systems'],['mce','MedChemExpress'],['罗氏','Roche'],['开曼','Cayman Chemical'],['金斯瑞','GenScript'],['普利莱','Applygen'],['欣博盛','NeoBioscience'],['赛信通','Cell Signaling Technology'],['爱博泰克','ABclonal'],['艾博抗','Abcam'],['华安生物','Huabio'],['普洛梅格','Promega'],['ptg','Proteintech'],['康为世纪','CWBIO'],['scbt','Santa Cruz Biotechnology'],['梯希爱','TCI'],['millipore','Sigma-Aldrich'],['licor','LICORbio'],['赛默飞世尔','Thermo Fisher'],['thermoscientific','Thermo Fisher'],['thermofisherscientific','Thermo Fisher'],['cayman','Cayman Chemical'],['mercksigma','Sigma-Aldrich']])
const names=new Map([...directory.rows.filter(r=>!r.general).map(r=>[norm(r.brand),r.brand]),...directory.list.map(([b])=>[norm(b),b]),...brandWords])
// Separate explicit brand prefixes from intact catalogue codes. Do not
// infer brands from short catalogue prefixes such as "ab" alone.
const splitBrand=value=>clean(value).replace(/^(赛默飞世尔|赛默飞|三鹰|碧云天|普洛麦格|普洛梅格|默克|西格玛|CST|Abcam|Bio-?Rad|Thermo(?:\s*Fisher)?|Pierce|Invitrogen|Gibco|Promega|Proteintech|Sigma(?:-Aldrich)?|Merck|Cayman|Selleck|ABclonal|MCE)(?:\s*(?:货号|[#:：-])\s*|(?=[a-z]{0,4}\d|抗体|试剂))(?=[a-z]{0,4}\d|抗体|试剂)/iu,'$1 ')
function brandMentions(q){
  const lower=splitBrand(q).toLowerCase()
  const terms=lower.split(/[\s:，,、（）()\[\]]+/).filter(Boolean)
  const named=new Set()
  for(let i=0;i<terms.length;i++){
    for(let len=Math.min(4,terms.length-i);len>0;len--){
      const candidate=norm(terms.slice(i,i+len).join(' '))
      if(candidate.length<2||!names.has(candidate))continue
      named.add(names.get(candidate));i+=len-1;break
    }
  }
  for(const [word,name] of brandWords)if(/[\u3400-\u9fff]/u.test(word)&&lower.includes(word))named.add(name)
  return {named,terms}
}
function consistentMatch(rows,q){
  if(!rows.length)return rows
  const {named,terms}=brandMentions(q)
  if(!named.size)return rows
  if(terms.includes('gibco'))return rows.filter(r=>[r.brand,...r.aliases||[]].some(x=>norm(x)==='gibco'))
  return rows.filter(p=>[...named].some(brand=>brandMatch(p,brand)||brandKey(p.brand)===brand))
}
export function brandMatch(p,value){
  const k=norm(value)
  if(!k||restricted(value))return false
  return norm(p.brand)===k||brandWords.get(k)===p.brand||(p.aliases||[]).some(x=>norm(x)===k)
}
// Keep vendor suffixes. Only these explicitly checked aliases may resolve to
// a parent code. Product cards still show the separate packaging options.
const checkedPacks={P8340:{'1 mL':'P8340-1ML','5 mL':'P8340-5ML'},PHR1004:{'1 g':'PHR1004-1G'},PHR1005:{'1 g':'PHR1005-1G','10 g':'PHR1005-10G'},C0750:{'5 g':'C0750-5G','100 g':'C0750-100G','500 g':'C0750-500G','1 kg':'C0750-1KG'}}
const checkedCodes=Object.fromEntries(Object.entries(checkedPacks).flatMap(([id,sizes])=>Object.values(sizes).map(code=>[code,id])))
export const packCode=(id,size)=>Object.hasOwn(checkedPacks,id)?checkedPacks[id][size]:undefined
export function orderedVariant(q){
  const tokens=splitBrand(q).toUpperCase().replace(/[‐‑–—]/g,'-').split(/[^A-Z0-9_-]+/)
  return tokens.find(t=>Object.hasOwn(checkedCodes,t))
}
export function vendorCode(q){
  const code=orderedVariant(q)
  return code&&checkedCodes[code]
}
const brandKey=b=>Object.hasOwn(aliases,b)?aliases[b]:b
const order=x=>typeOrder.indexOf(x.type)
const cityKey=city=>clean(city).replace(/市$/u,'')
export function cityNames(rows,province){
  if(!province)return []
  return [...new Set(rows.flatMap(r=>{
    if(r.localities?.[province])return r.localities[province]
    if(r.region!==province)return []
    return [...r.cities||[],...r.exceptCities||[],...r.mentioned||[]].filter(c=>c!==province)
  }))].sort((a,b)=>a.localeCompare(b,'zh-CN'))
}
function available(row,province,customer,city){
  if(city){
    if(row.exceptCities?.includes(city))return false
    if(row.cities?.length&&!row.cities.includes(city)&&(!row.onlyProvince||province===row.onlyProvince))return false
  }
  if(customer==='企业'&&(row.noEnterprise||row.scope.includes('仅限名录列明的科研客户')))return false
  if(!province)return true
  if(row.exclude?.includes(province))return false
  const text=row.region||row.coverage
  return /^(?:全国|中国区|中国大陆)/.test(text)||text.includes(province)
}
export function rowsFor(rows,brand,sku='',province='',customer='',district=''){
  const city=cityKey(district)
  if(province&&!provinces.includes(province)||customer&&!['科研','企业'].includes(customer)||city&&(!province||!cityNames(rows,province).includes(city)))return []
  return rows.filter(row=>!row.general&&(row.sku?brand===row.brand:brandKey(brand)===row.brand)&&(!row.sku||row.sku.toLowerCase()===sku.toLowerCase())&&available(row,province,customer,city))
    .sort((a,b)=>order(a)-order(b)||byRegion(b,province,city)-byRegion(a,province,city))
}
export function findItems(rows,q,kind='',region='',app=''){
  if(restricted(q))return []
  q=splitBrand(q)
  const code=vendorCode(q)
  if(code)return consistentMatch(search(rows,code,kind,region,app),q)
  const direct=search(rows,q,kind,region,app)
  if(!clean(q))return direct
  if(direct.length)return consistentMatch(direct,q)
  const literal=clean(q).toLowerCase().replace(/[‐‑–—]/g,'-')
  const tokens=literal.split(/[^a-z0-9_.-]+/).filter(Boolean)
  const matched=search(rows,'',kind,region,app).filter(p=>[p.sku,p.rrid].some(code=>code&&tokens.includes(code.toLowerCase())))
  if(matched.length)return consistentMatch(matched,q)
  // Normalise common translations but leave clone, modification and model
  // suffixes intact. Do not turn an unknown SKU into a generic match.
  const term=literal.replace(/(?:蛋白质?检测试剂盒|蛋白质?定量试剂盒|protein assay kit|试剂盒|试剂|产品)$/i,'').trim()
  return term&&term!==literal?consistentMatch(search(rows,term,kind,region,app),q):[]
}
const byRegion=(r,province,city)=>{
  if(city&&r.cities?.includes(city))return 4
  if(city&&r.mentioned?.includes(city))return 3
  if(province&&!r.exclude&&!r.local&&(r.region||r.coverage).includes(province))return 2
  return province&&r.local?1:0
}
export function findChannels(rows,catalog,{query='',province='',city='',customer='',type=''}={}){
  const q=splitBrand(query)
  if(restricted(query)||restricted(q)||q.length>125||province&&!provinces.includes(province)||customer&&!['科研','企业'].includes(customer))return []
  city=cityKey(city)
  if(city&&(!province||!cityNames(rows,province).includes(city)))return []
  const candidates=rows.filter(x=>(!type||x.type===type||type==='综合渠道'&&x.general)&&available(x,province,customer,city))
  const sort=(a,b)=>byRegion(b,province,city)-byRegion(a,province,city)||order(a)-order(b)
  if(!q)return candidates.sort(sort)
  const queryKey=norm(q)
  let matched=findItems(catalog,q)
  const canonical=rows.find(r=>norm(r.brand)===queryKey)?.brand||brandWords.get(queryKey)
  const terms=q.split(/\s+/).map(norm).filter(Boolean)
  if(canonical){
    const parentOnly=['gibco','pierce','invitrogen','millipore','thermoscientific'].includes(queryKey)
    const brandRows=candidates.filter(r=>(!parentOnly||!r.sku)&&(r.brand===canonical||(canonical==='Supelco'&&!r.sku&&r.brand==='Sigma-Aldrich')))
    return brandRows.sort((a,b)=>Number(!!a.sku)-Number(!!b.sku)||sort(a,b)).map(r=>parentOnly?{...r,scope:'仅匹配到品牌集团，具体产品与授权待核。'+r.scope}:r)
  }
  const ids=matched.filter(p=>norm(p.sku)===queryKey||norm(p.rrid)===queryKey)
  if(ids.length)matched=ids
  if(matched.length){
    return candidates.filter(r=>matched.some(p=>(r.sku?r.brand===p.brand:r.brand===brandKey(p.brand))&&(!r.sku||r.sku===p.sku))).sort((a,b)=>Number(!!b.sku)-Number(!!a.sku)||sort(a,b))
  }
  const ordinary=candidates.filter(r=>{
    const hay=norm([r.brand,r.company,r.aliases,r.sku].filter(Boolean).join(' '))
    return terms.length>0&&(hay.includes(queryKey)||terms.every(t=>hay.includes(t)))
  }).sort(sort)
  if(ordinary.length||terms.length<2)return ordinary
  // Offer a brand-only enquiry when that brand is explicit but the product
  // is not indexed. No new product, domestic availability or price is inferred.
  const {named}=brandMentions(q)
  if(named.size!==1)return []
  const [stated]=named
  return candidates.filter(r=>!r.sku&&r.brand===brandKey(stated)).map(r=>({...r,scope:'只匹配到品牌，具体产品待核。'+r.scope})).sort(sort)
}
export function channelStats(rows){
  const agents=rows.filter(x=>x.type==='厂家列名')
  return {agents:new Set(agents.map(x=>x.company)).size,links:new Set(agents.map(x=>x.brand+'|'+x.company)).size,placements:agents.length,brands:new Set(rows.filter(x=>!x.general).map(x=>x.brand)).size,platforms:rows.filter(x=>x.general).length}
}
// One line per public directory name. Do not guess legal equivalence from
// transliterations or merge similarly named regional distributors.
export function companyExport(rows,checked,more=false){
  const records=new Map()
  for(const r of rows){
    if(r.type!=='厂家列名')continue
    const company=records.get(r.company)||[]
    company.push(r)
    records.set(r.company,company)
  }
  const list=a=>[...new Set(a.filter(Boolean))].join(' | ')
  return [['原厂列名单位（原文名称或公开简称）','涉及品牌','品牌及地区（部分为名录所在地）','各品牌的客户及供货限制','公开业务渠道','原厂名录','供应商入口','核对日期','按品牌转询（与代理商直联分开）','转询来源',...(more?['企业公开联络（非品牌专线）','联络出处']:[])],
    ...[...records].sort(([x],[y])=>x.localeCompare(y,'zh-CN')).map(([name,rs])=>[
      name,list(rs.map(r=>r.brand)),list(rs.map(r=>r.brand+' · '+r.coverage)),
      list(rs.map(r=>r.brand+' · '+r.scope)),list(rs.map(r=>r.contact)),list(rs.map(r=>r.url)),list(rs.map(r=>r.shop)),checked,
      list(rs.map(r=>r.office&&r.brand+' · '+r.office.label+' · '+r.office.contact)),list(rs.map(r=>r.office?.url)),
      ...(more?[list(rs.map(r=>r.business?.contact)),list(rs.map(r=>r.business?.url))]:[])
    ])]
}
export function channelExport(rows,checked,more=false){
  return [['品牌','国内对接单位或平台','证据类型','地区或名录所在地','产品或客户范围','货号','公开联系方式','查阅日期','信息来源','订购或查询入口','补充来源','品牌转询渠道','品牌转询联系方式','转询来源',...(more?['企业公开联络（非品牌专线）','联络出处']:[])],...rows.map(r=>[r.brand,r.company,r.type,r.coverage,r.scope,r.sku||'',r.contact||'',checked,r.url,r.shop||'',r.other||'',r.office?.label||'',r.office?.contact||'',r.office?.url||'',...(more?[r.business?.contact||'',r.business?.url||'']:[])])]
}
export function shortChannels(rows,checked,max=3){
  return {checked,total:rows.length,rows:rows.slice(0,max).map(({brand,company,type,coverage,scope,url,contact,shop,sku,via,business})=>({brand,company,type,coverage,scope,url,contact,shop,sku,...(via?{via}:{}),...(!contact&&business?{business}:{})})),note:contactNotes}
}

export function unpackChina({checked,rows,list,providers,brandOffices={}}){
  // A brand enquiry is distinct from a regional distributor's own phone or mailbox.
  const named=rows.map(r=>r.type==='厂家列名'&&Object.hasOwn(brandOffices,r.brand)?{...r,office:brandOffices[r.brand],...(!r.contact&&Object.hasOwn(commercial.companies,r.company)?{business:commercial.companies[r.company]}:{})}:r)
  return {checked,rows:[...named,...list.map(([brand,i])=>({brand,...providers[i]}))]}
}
