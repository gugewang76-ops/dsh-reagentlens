import React,{useState} from 'react'
import data from './china.json'
import catalog from './catalog.json'
import {restricted,unavailable} from './core.js'
import {typeOrder,provinces,cityNames,contactNotes,findChannels,channelStats,companyExport,channelExport,unpackChina} from './china.js'

const {rows,checked}=unpackChina(data)
const stats=channelStats(rows)
const external={target:'_blank',rel:'noopener noreferrer',referrerPolicy:'no-referrer'}

function Channel({r}){
  const source=r.example?'使用案例':r.type==='地区限制'?'官网历史提示':r.type==='国内商品页'?'查看中国区货号':r.type==='品牌查代理'?'官网查代理':r.type==='厂家列名'?'原厂名录':r.type==='供应商目录'?'供应商目录':r.type==='品牌订购'?'品牌官网':'平台入口'
  return <article className="rl-distributor">
    <div className="rl-line"><small>{r.brand}{r.sku?' · '+r.sku:''}</small><span className={'rl-tag '+(r.type==='地区限制'?'rl-caution':r.general||r.type==='供应商目录'?'rl-muted':'')}>{r.type}</span></div>
    <h3>{r.company}</h3>
    <div className="rl-area">{r.coverage}{r.local?' · 非服务边界':''}</div>
    <p>{r.scope}</p>
    {r.contact&&<small className="rl-contact">{r.office?"单位直联　":""}{r.contact}</small>}
    {r.business&&<div className="rl-enquiry"><a {...external} href={r.business.url}>企业联络出处 · {r.business.kind} ↗</a><small className="rl-contact">单位公开联络　{r.business.contact}</small><small>联系后请核实产品线和区域。</small></div>}
    {r.office&&<div className="rl-enquiry"><a {...external} href={r.office.url}>{r.contact||r.business?"品牌转询":"可向品牌转询"} ↗</a><small>{r.office.label}</small><small className="rl-contact">{r.office.contact}</small></div>}
    <div className="rl-route-links"><a {...external} href={r.url}>{source} ↗</a>{r.shop&&r.shop!==r.url&&<a {...external} href={r.shop}>{r.type==='厂家列名'||r.type==='供应商目录'?'供应商入口':r.type==='品牌查代理'||r.type==='国内商品页'||r.type==='地区限制'?'官方入口':'进入商城'} ↗</a>}{r.other&&<a {...external} href={r.other}>{r.type==='地区限制'?'复查中国站':'订购说明'} ↗</a>}</div>
  </article>
}
const Select=({label,value,options,onChange})=><select aria-label={label} value={value||''} onChange={e=>onChange(e.target.value)}><option value="">{label}</option>{options.map(v=><option key={v} value={v}>{v}</option>)}</select>
export function Procurement({s,patch,go,download}){
  const {chinaQuery:q='',province='',city='',buyer='',sourceType:type=''}=s
  const [limit,setLimit]=useState(12)
  const change=part=>{setLimit(12);patch(part)}
  const bad=restricted(q)
  const cities=cityNames(rows,province)
  const found=findChannels(rows,catalog,{query:q,province,city,customer:buyer,type})
  const linked=catalog.find(p=>p.sku.toLowerCase()===q.trim().toLowerCase())
  const channels=found.filter(r=>!r.general)
  const firms=companyExport(found,checked,true)
  const other=found.filter(r=>r.general)
  const generic=rows.filter(r=>r.general&&(!type||type===r.type))
  const platforms=type==='综合渠道'||!q.trim()||other.length?other:generic
  return <div className="rl-intro rl-cn">
    <div className="rl-line"><h2>国内采购渠道</h2><small>核对日期 {checked} · 本地查询，不调用模型</small></div>
    <p>收录 {stats.brands} 个品牌条目，{stats.agents} 家原厂列名单位（按名称去重），{stats.links} 组品牌与单位对应关系。</p>
    <div className="rl-search">
      <input aria-label="查询国内采购" maxLength={125} placeholder="品牌、货号、试剂名或经销商，如 786-572" value={q} onChange={e=>change({chinaQuery:e.target.value})}/>
      {q&&<button className="rl-link" onClick={()=>change({chinaQuery:''})}>清空</button>}
      <button className="rl-btn rl-fill" disabled={!found.length||bad} onClick={()=>download('试剂仓库-国内采购渠道',channelExport(found,checked,true))}>导出渠道 CSV</button>
    </div>
    <div className="rl-examples"><small>试试</small><button aria-pressed={type==='综合渠道'} className="rl-chip rl-wholesale" onClick={()=>change({chinaQuery:'',sourceType:type==='综合渠道'?'':'综合渠道'})}>综合平台 · {stats.platforms}</button>{['786-572','Sigma','Abcam','Novus','CST','Promega','TCI','ABclonal','优宁维','艾美捷'].map(t=><button key={t} aria-pressed={q===t} className="rl-chip" onClick={()=>change({chinaQuery:t,sourceType:''})}>{t}</button>)}</div>
    <div className="rl-filters">
      <Select label="全部省区" options={provinces} value={province} onChange={province=>change({province,city:''})}/>
      {!!cities.length&&<Select label="全部市区" options={cities} value={city} onChange={city=>change({city})}/>}
      <Select label="客户类型" options={['科研','企业']} value={buyer} onChange={buyer=>change({buyer})}/>
      <Select label="渠道类型" options={['综合渠道',...typeOrder]} value={type} onChange={sourceType=>change({sourceType})}/>
      {(province||buyer||type)&&<button className="rl-link" onClick={()=>change({buyer:'',province:'',city:'',sourceType:''})}>重置筛选</button>}
      {firms.length>1&&<button type="button" className="rl-link" onClick={()=>download('试剂仓库-原厂列名单位',firms)}>导出公司名录 · {firms.length-1} 家</button>}
      <small aria-live="polite">匹配 {found.length} 条</small>
    </div>
    {bad?<p>{unavailable}</p>:<>
      <div className="rl-disclaimer"><small>厂家列名、品牌订购和供应商自述分别展示。{contactNotes} 品牌转询用于核实经销关系，单位直联才是经销商的联系方式。未收录不代表无代理。</small>
      {province&&<small>筛选保留全国和范围待核的入口。市区采用原厂名录中的地名，可能有旧称。仅排除范围明确不符的市区，办事处所在地供就近联系。</small>}
      {buyer==='企业'&&<small>已隐藏仅限科研机构或不含企业的条目。其他窗口仍需确认客户资格。</small>}</div>
      {linked&&<div className="rl-line rl-jump"><span>{linked.brand} · {linked.sku} · {linked.name}</span><button className="rl-link" onClick={()=>go(linked.sku)}>回到产品 →</button></div>}
      {channels.length>0&&<><h3>品牌与经销单位 · {channels.length}</h3>
        <div className="rl-distributors">{channels.slice(0,limit).map((r,i)=><Channel key={i} r={r}/>)}</div>
        {limit<channels.length&&<button className="rl-btn rl-more" onClick={()=>setLimit(limit+24)}>显示更多 · 还剩 {channels.length-limit} 条</button>}</>}
      {!channels.length&&!other.length&&<p role="status">暂未找到直接记录。请尝试英文品牌名、完整货号或放宽筛选。</p>}
      {!!platforms.length&&<section className="rl-platforms"><h3>综合采购与询价 · {platforms.length}</h3>
        <small>以下通用入口另供查找供应商。平台可售品牌和货号待核，机构采购需本单位开通。{!other.length&&q.trim()?'补充入口不计入本次匹配与导出。':''}</small>
        <div className="rl-distributors">{platforms.map((r,i)=><Channel r={r} key={i}/>)}</div>
      </section>}
    </>}
  </div>
}
