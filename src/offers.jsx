import React from 'react'
import directory from './china.json'
import {cityNames,provinces,unpackChina} from './china.js'
import {amount,authorization,buyBook,buyExport,brandOnly,agentLink,priceText,stockText,leadText,modeText,isUnavailable} from './sourcing.js'
export const marketChina=unpackChina(directory)
const external={target:'_blank',rel:'noopener noreferrer',referrerPolicy:'no-referrer'}
const displayTime=date=>!date?'':date.includes('T')?new Date(date).toLocaleString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):date
export const currentBook=(p,location)=>buyBook(p,marketChina,location)
export const shortPrice=book=>{
  if(book.warning)return '国内有地区限制'
  const g=book.groups[0]
  const c=g?.comparison
  if(c?.count)return (book.online?'国内核对 ':'国内快照 ')+(c.count>1?'低至 ':'')+amount(c.best)+(book.groups.length>1?' · '+g.size:'')+(c.count>1?' · '+c.count+' 家标价':'')
  if(book.agents.length)return '国内渠道 '+book.agents.length+' 条 · 待询价'
  return '国内报价待询'
}
function Pick({label,values,value,set}){
  return <select aria-label={label} value={value||''} onChange={e=>set(e.target.value)}>
    <option value="">{label}</option>{values.map(v=><option key={v}>{v}</option>)}</select>
}
export function Delivery({location,patch}){
  const {province,city,customer}=location
  const cities=cityNames(marketChina.rows,province)
  return <div className="rl-filters rl-shipping">
    <span>国内收货地</span>
    <Pick label="全国省区" values={provinces} value={province} set={province=>patch({province,city:''})}/>
    {cities.length>0&&<Pick label="收货城市" values={cities} value={city} set={city=>patch({city})}/>}
    <Pick label="采购方" values={['科研','企业']} value={customer} set={buyer=>patch({buyer})}/>
    {(province||customer)&&<button className="rl-link" onClick={()=>patch({province:'',city:'',buyer:''})}>清除地区和采购方</button>}
    <small>按名录范围筛选 · 全国及配送范围待核的渠道保留</small></div>
}
function Authority({url}){
  return url?<div className="rl-ways"><a {...external} href={url}>原厂渠道授权核验 ↗</a><small>向商家索取凭证，核对适用品类和有效期。</small></div>:null
}
function Agent({a}){
  const link=agentLink(a)
  return <div className="rl-seller rl-agent">
    <div className="rl-line"><strong>{a.company}</strong><span className="rl-stamp">{a.type}</span></div>
    <small>{a.coverage}{a.local?' · 所在地，配送另核':''} · {a.scope}</small>
    <small className="rl-call">{a.via}　{a.contact}</small>
    <div className="rl-ways">
      {link&&<a {...external} href={link}>{a.type==='品牌查代理'?'查代理':a.shop?'购买咨询':'品牌或供应商入口'} ↗</a>}
      {link!==a.url&&<a {...external} href={a.url}>{a.type==='厂家列名'?'原厂名录':'渠道出处'} ↗</a>}
      {a.business&&<a {...external} href={a.business.url}>企业联络出处 · {a.business.kind} ↗</a>}
      {a.office&&<a {...external} href={a.office.url}>品牌转询 ↗</a>}
    </div>
    {a.office&&a.via!=='品牌转询'&&<small>品牌转询　{a.office.contact}</small>}
  </div>
}
function Agents({rows,checked,unknown=false}){
  if(!rows.length)return null
  const show=rows.length>3?2:rows.length
  return <div className="rl-agents">
    <div className="rl-line"><b>{unknown?'品牌渠道':'代理与经销单位'} · {rows.length}</b><small>名录 {checked}</small></div>
    <small>具体货号待核 · 人民币报价待询 · 库存与交期待确认</small>
    {rows.slice(0,show).map((a,i)=><Agent key={i} a={a}/>)}
    {rows.length>show&&<details><summary>展开其余 {rows.length-show} 条渠道</summary>
      {rows.slice(show).map((a,i)=><Agent key={i} a={a}/>)}
    </details>}
  </div>
}
export function AntibodyDirectory({record:r,location,patch,download}){
  const places=[location.province,location.city,location.customer].filter(Boolean).join(' · ')||'全国'
  const all=React.useMemo(()=>brandOnly(marketChina,r.brand,{}),[r.brand])
  const rows=React.useMemo(()=>brandOnly(marketChina,r.brand,location),[r.brand,location.province,location.city,location.customer])
  const [open,setOpen]=React.useState(false)
  if(!all.length)return null
  const top=rows[0]
  const office=top?.office
  const exportRows=()=>download('试剂仓库-'+r.sku+'-国内询价渠道',[
    ['靶点','品牌','拟询货号','名录类别','企业','覆盖地区','联系渠道','联系电话或邮箱','联系来源','订购或咨询入口','名录核对日期','说明'],
    ...rows.map(c=>[r.gene,c.brand,r.sku,c.type,c.company,c.coverage,c.via,c.contact,c.contactUrl||c.url,c.shop||c.url,marketChina.checked,'品牌名录，具体货号、授权、价格、库存和交期均待确认'])
  ])
  return <div className="aw-directory rl-market">
    <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>国内经销与询价 · {places} · {rows.length} 条</summary>
      {open&&<>
        <Delivery {...{location,patch}}/>
        <div className="rl-line">
          <small>品牌名录中的渠道，未确认销售 {r.sku}。采购前请核实授权与供货范围。</small>
          {!!rows.length&&<button type="button" className="rl-link" onClick={exportRows}>导出询价渠道</button>}
        </div>
        <Authority url={authorization(all[0].brand)}/>
        {rows.length?<Agents rows={rows} checked={marketChina.checked} unknown/>:<small>当前地区没有匹配的名录，可清除筛选后查看其他地区。</small>}
      </>}
    </details>
    {!open&&top&&<small>{office?.label||top.company} · <a {...external} href={office?.url||top.contactUrl||top.url}>{office?.contact||top.contact||'查询联系方式'} ↗</a> · 货号供货待确认</small>}
  </div>
}
export function BrandFallback({query,location}){
  const rows=brandOnly(marketChina,query,location)
  if(!rows.length)return null
  return <div className="rl-market rl-brand-only"><strong>{rows[0].brand} · 国内采购</strong>
    <small>仅匹配到品牌，尚未核对该货号及规格。可按地区联系下列渠道。</small>
    <Authority url={authorization(rows[0].brand)}/>
    <Agents rows={rows} checked={marketChina.checked} unknown/></div>
}
function Offer({r,comparison}){
  const official=r.type==='国内商品页'
  const buyLabel=official?'中国区商品页':r.type==='商家报价表'?'报价与联系':'商品与购买'
  const low=r.delta===0&&comparison.count>=2
  return <div className={'rl-seller'+(low?' rl-low':'')}>
    <div className="rl-seller-top"><strong>{r.company}</strong><b className="rl-amt">{priceText(r)}</b></div>
    <div className="rl-line"><small>{r.type} · {r.coverage}{r.code?' · '+r.code:''}</small>
      {low?<em>最低公开标价</em>:r.delta>0?<small>高 {amount(r.delta)}</small>:null}
    </div>
    {r.promo!=null&&<div className="rl-promo">{r.condition.replace(/，资格另核$/u,'')} {amount(r.promo)} · {r.undated?'截止日未注明':'至 '+r.until}，资格待核</div>}
    <div className="rl-fulfil"><span>库存　<b>{stockText(r.stock)}</b></span><span>交期　<b>{leadText(r.lead)}</b></span></div>
    {isUnavailable(r.stock)&&<small className="rl-caution">页面缺货，暂不参加比价。</small>}
    {r.history&&<small>历史参考 {amount(r.history.price)} · {r.history.checked}，未参与本轮比价</small>}
    {r.note&&<small>{r.note}</small>}
    <small className="rl-call">{r.contact==='商品页在线咨询'?'':r.via+'　'}{r.contact}</small>
    <div className="rl-ways">
      {r.business&&r.business.contact!==r.contact&&<a {...external} href={r.business.url}>{r.business.kind?.startsWith('第三方')?'企业名录电话（待核）':'企业直联'} {r.business.contact} ↗</a>}
      <a href={r.url} {...external}>{buyLabel} ↗</a>
      {r.shop&&r.url!==r.shop&&<a href={r.shop} {...external}>{r.terms?'查询分区销售':'订购入口'} ↗</a>}
      {r.terms&&<a {...external} href={r.terms}>币种依据 ↗</a>}
      {r.contactUrl&&r.contactUrl!==r.url&&<a {...external} href={r.contactUrl}>联络来源 ↗</a>}
    </div>
    <small className={r.state==='unread'?'rl-caution':''}>{modeText(r.state,r.reused)} · {displayTime(r.date)}</small>
  </div>
}
function PackGroup({group:g}){
  const c=g.comparison
  const other=g.entries.every(o=>o.additional)
  return <div className="rl-offergroup">
    <div className="rl-breakdown">
      <div className="rl-line"><b>{g.size}{g.requested?' · 指定包装':other?' · 其他包装':''}</b><span>{c.count>1?c.count+' 家可比':c.count?'1 家标价':'暂无可比价'}</span></div>
      {c.count>1?<strong>最低 {amount(c.best)}　{c.spread?'价差 '+amount(c.spread):'各家同价'}</strong>:
        c.count===1?<strong>公开标价 {amount(c.best)}</strong>:null}
      {c.deal&&<small>若符合优惠条件，{c.deal.company} 活动价为 {amount(c.deal.price)}，比最低标价少 {amount(c.deal.save)}。</small>}
    </div>
    {g.entries.map((r,i)=><Offer key={i} r={r} comparison={c}/>)}
  </div>
}
export function Purchase({book:b,buy,download,compact=false}){
  if(!b)return null
  const count=b.groups.reduce((n,g)=>n+g.comparison.count,0)
  const warning=b.warning
  const foot=(buy||download)&&<div className="rl-ways rl-local">
    {buy&&<button type="button" className="rl-link" onClick={()=>buy(b.sku)}>查看渠道与平台 →</button>}
    {download&&<button type="button" className="rl-link" onClick={()=>download('试剂仓库-国内比价-'+b.sku,buyExport([b]))}>导出国内比价 CSV</button>}
  </div>
  const head=<div className="rl-line rl-buyhead">
    <strong>国内采购与比价</strong><small>{warning?'地区限制':b.legacy?'商家未刷新':b.online?'联网结果 · CNY':'目录快照 · CNY'}</small>
  </div>
  const content=<>
    {b.legacy&&<div className="rl-caution" role="status">商家数据没有随官网刷新。请在「插件」里停用并重新启用试剂仓库，再点「刷新证据」。旧报价已排除。</div>}
    {warning&&<div className="rl-caution">{warning.scope}<small>{warning.contact}</small>
      <a {...external} href={warning.other||warning.url}>复核地区限制 ↗</a></div>}
    {b.filtered>0&&<small>已隐藏 {b.filtered} 条不在收货地区的商家记录。</small>}
    {!warning&&<Authority url={b.authorization}/>}
    {b.groups.map(g=><PackGroup key={g.size} group={g}/>)}
    {!!b.agents.length&&<Agents rows={b.agents} checked={b.checked}/>}
    {!warning&&!b.offers.length&&!b.agents.length&&<small>当前范围尚无明确渠道，可查看综合平台。</small>}
    {!!b.offers.length&&<small className="rl-explain">{count>0?'按同品牌、同货号和同包装比较人民币标价，优惠单列。':''}商家上架不代表原厂授权。税运、可售库存及到货日另核。</small>}
    {foot}
  </>
  if(compact)return <details className="rl-market rl-compact"><summary>国内采购与比价 · {shortPrice(b)}</summary>{content}</details>
  return <div className="rl-market">{head}{content}</div>
}
export function ExportPurchase({books,download}){
  if(!books.length)return null
  return <button type="button" className="rl-btn" onClick={()=>download('试剂仓库-国内比价',buyExport(books))}>导出国内比价 CSV</button>
}
