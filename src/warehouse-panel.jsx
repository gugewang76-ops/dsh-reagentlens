import React,{useEffect,useRef,useState} from 'react'
import {reasons} from './bridge.js'
import {publicTerm,publicLink,splitGroups,groupId,offerId,moneyOK} from './warehouse-data.js'
import {amount,stockText,leadText,priceText,brandOnly,isUnavailable,beijingDay} from './sourcing.js'
import {marketChina,BrandFallback} from './offers.jsx'
export const external={target:'_blank',rel:'noopener noreferrer',referrerPolicy:'no-referrer'}
export const timeLabel=date=>date?new Date(date).toLocaleString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):''
export function SearchIcon({size=19}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m16 16 6 6"/></svg>}
export function Receipt({r}){
  if(!r)return null
  const messages={saved:'已存入服务器',pending:'暂存本机，将自动补传',unsaved:'保存失败，请导出备份',disabled:'未配置服务器',host:'DSH 服务未就绪',offline:'服务器未连接',connected:'服务器已连接'}
  return <span className={'rw-receipt rw-'+r.state}><i/>{r.reason||messages[r.state]||'同步状态未知'}{r.pending>0?' · '+r.pending+' 条待同步':''}</span>
}
export function useShelf(rpc,session){
  const [shelf,set]=useState(session.shelf)
  const [checking,setChecking]=useState(false)
  const current=useRef(),timer=useRef()
  const reload=async(force=false,mayRetry=true)=>{
    if(!rpc)return
    clearTimeout(timer.current)
    current.current?.abort()
    const ctrl=current.current=new AbortController()
    setChecking(true)
    let s
    try{
      s=await rpc({op:'recent',refresh:force===true},ctrl.signal)
      if(!['connected','offline','disabled'].includes(s?.state))throw Error('missing host')
    }catch(error){s={state:'host',recent:[],reason:reasons[error.kind]}}
    if(ctrl.signal.aborted)return
    session.shelf=s
    setChecking(false)
    set(s)
    // Retry only the read-only connection check. Never repeat a model or supplier request.
    if(mayRetry&&(s.state==='offline'||s.state==='host')){
      timer.current=setTimeout(()=>reload(false,false),s.state==='offline'?12500:1800)
    }
  }
  useEffect(()=>{
    if(!rpc)return
    timer.current=setTimeout(()=>reload(),180)
    return ()=>{clearTimeout(timer.current);current.current?.abort()}
  },[rpc])
  return {shelf,reload,checking}
}
export function Recent({shelf,onSelect,refresh,checking}){
  return <details className="rw-recent">
    <summary>{checking?<span>正在连接</span>:shelf?<Receipt r={shelf}/>:<span>正在连接</span>} <span>查询记录</span><span aria-hidden="true">⌄</span></summary>
    <div className="rw-pop">
      <div className="rl-line"><strong>最近查询</strong><small>{shelf?.totals?.runs!=null?shelf.totals.runs+' 次记录':'本机连接'}</small></div>
      {shelf?.state!=='disabled'&&<button type="button" className="rl-link" disabled={checking} onClick={refresh}>{checking?'正在连接…':shelf?.state==='connected'?'刷新记录':'重新连接'}</button>}
      {shelf?.recent?.length?shelf.recent.map(x=><button key={x.mode+'-'+x.query} onClick={e=>{e.currentTarget.closest('details').open=false;onSelect(x)}}><span><b>{x.mode==='antibody'?'抗体':'采购'}</b>{x.query}</span><small>{timeLabel(x.stamp)}</small></button>):<small>{shelf?.state==='disabled'?'当前未配置私有数据库。':shelf?.state==='host'?'请在 DSH 完成加载后重连。如刚升级，请保存会话并重启 DSH。':shelf?.state==='offline'?'服务器暂不可用。可重试连接，未同步的记录将在连接恢复后补传。':'联网调研后可在此查阅记录。'}</small>}
      <small>仅保存公开产品信息和来源。点击记录可回看或刷新。</small>
    </div>
  </details>
}
export function NetworkOption({checked,change}){
  return <label className="rw-network"><input type="checkbox" checked={checked} onChange={e=>change(e.target.checked)}/><span>报价不足时扩展搜索</span><small>最多 1 次 DSH 搜索，可能计费</small></label>
}
export function useResearch({rpc,session,query,extended,onDone,onCatalog,slot='warehouse'}){
  const [v,set]=useState(()=>session[slot]?.input===query?session[slot]:null)
  const ctrl=useRef()
  const show=change=>{const data={input:query,...change};set(data);if(!data.busy&&data.result)session[slot]=data}
  useEffect(()=>{
    set(session[slot]?.input===query?session[slot]:null)
    return ()=>{ctrl.current?.abort();ctrl.current=null}
  },[query])
  const execute=async(opts={})=>{
    if(ctrl.current||!query||!rpc)return
    const ac=ctrl.current=new AbortController()
    let old
    try{
      const target=publicTerm(opts.target||(v?.input===query&&(v.result?.query||v.old?.query))||query)
      show({busy:'正在读取历史记录'})
      old=await rpc({op:'history',query:target},ac.signal)
      if(ac.signal.aborted)return
      if(opts.onlyHistory){show({old});return}
      show({busy:old.rows.length?'正在刷新价格、库存和交期':'正在核对国内商品页与报价',old})
      const result=await rpc({op:'explore',query:target,extended,rediscover:!!opts.rediscover},ac.signal)
      if(ac.signal.aborted)return
      show({result})
      if(result.catalog)onCatalog?.(result.catalog,result.receipt)
      onDone?.()
    }catch(err){if(!ac.signal.aborted)show({error:err.message||'查询未完成，可重试。',old})}
    finally{if(ac===ctrl.current)ctrl.current=null}
  }
  const cancel=()=>{
    ctrl.current?.abort();ctrl.current=null
    show({error:'本次刷新已停止。已发出的扩展搜索可能计费。',old:v?.old})
  }
  const clear=()=>{ctrl.current?.abort();ctrl.current=null;delete session[slot];set(null)}
  return {...(v?.input===query?v:{}),execute,cancel,clear,query}
}
const header=['检索词','品牌','完整货号','商品名称','包装','商家','来源类型','联络方式','联络用途','购买或询价链接','报价状态','公开标价 CNY','同组最低 CNY','价差 CNY','优惠价 CNY','优惠截止','库存','货期','覆盖范围','核对时间','上次价格 CNY','上次库存','上次交期','历史时间','联系人来源']
function exportResult(d,download){
  const groups=splitGroups(d.rows)
  const sheet=groups.flatMap(g=>g.rows.map(r=>[d.query,g.brand,g.sku,g.name,r.size,r.company,r.type,r.contact,r.via,r.url,
    r.state==='unread'?'未刷新':r.locked?'登录可见':r.price?r.basis||'公开标价':'待询价',r.price??'',g.comparison.count>=2?g.comparison.best:'',g.comparison.count>=2?g.comparison.spread:'',
    r.promo??'',r.until,stockText(r.stock),leadText(r.lead),r.coverage,r.date,r.previous?.price,r.previous?.stock,r.previous?.lead,r.previous?.date,r.contactUrl]))
  const leads=d.links.map(x=>[d.query,'','',x.title,'',x.site,'待核实线索','','',x.url,'不参与比价',...Array(header.length-11).fill('')])
  download('试剂仓库-联网采购比价',[header,...sheet,...leads])
}
function History({rows,loading}){
  const seen=new Set()
  const brief=rows.filter(r=>!seen.has(offerId(r))&&seen.add(offerId(r)))
  if(!brief.length)return null
  return <section className="rw-history">
    <strong>上次记录 · {loading?'刷新中':'仅供参考'}</strong><small>以下价格和库存来自上次成功读取，不参与本轮比价。</small>
    {brief.slice(0,8).map(r=><div key={offerId(r)}><span>{r.brand} · {r.sku} · {r.size}<small>{r.company} · {timeLabel(r.date)}</small></span><span>{priceText(r)}<small>{stockText(r.stock)} · {leadText(r.lead)}</small></span></div>)}
  </section>
}
function Delta({row:r}){
  const old=r.previous
  if(!old||!old.date||old.date===r.date)return null
  const diff=r.price&&old.price?Math.round((r.price-old.price)*100)/100:null
  const marks=[diff==null?'':diff===0?'标价未变':diff>0?'上涨 '+amount(diff):'下降 '+amount(-diff),old.stock&&r.stock&&old.stock!==r.stock?'库存有变':'',old.lead&&r.lead&&old.lead!==r.lead?'货期有变':''].filter(Boolean)
  const points=old.history||[]
  return <details className="rw-delta"><summary>{marks.join(' · ')||'上次记录'} <span>· {timeLabel(old.date)}</span></summary>
    <small>{old.price?amount(old.price):old.locked?'需登录':'上次未见公开标价'} · 库存 {stockText(old.stock)} · 交期 {leadText(old.lead)}</small>
    {points.length>1&&<small>近期标价 {points.slice(0,5).map(p=>timeLabel(p.date)+' '+amount(p.price)).join(' / ')}</small>}
  </details>
}
function GroupOffer({g,select}){
  const c=g.comparison,more=c.count>1
  return <article className="rw-offer">
    <div className="rw-offer-top"><div>
      <div className="rw-code">{g.brand} <strong>{g.sku}</strong><span>{g.size}</span></div>
      <h4>{g.name}</h4>
    </div><div className="rw-score">{more?<><strong>{c.count} 家可比 · 最低 {amount(c.best)}</strong><small>{c.spread?'同包装价差 '+amount(c.spread):'公开标价相同'}</small></>:<small>{c.count?'仅 1 家有可比标价':'尚无可比标价'}</small>}</div></div>
    {g.rows.map(r=>{
      const low=more&&moneyOK(r.price)&&r.price===c.best&&!isUnavailable(r.stock)&&!r.blocked&&r.state==='verified'&&r.day===c.day
      return <div className="rw-merchant" key={offerId(r)}>
        <div><strong>{r.company}</strong><small>{[r.type,r.coverage].filter(Boolean).join(' · ')}</small>
          <small>{r.via||'联系'} · {r.contactUrl?<a href={r.contactUrl} {...external}>{r.contact} ↗</a>:r.contact||'商品页咨询'}</small>
          <Delta row={r}/></div>
        <div><strong className={low?'rw-cheapest':''}>{r.state==='unread'?'未能刷新':priceText(r)}</strong>{low&&<b>最低</b>}
          <small>{r.price?r.basis||'公开标价':r.state==='listed'?'已找到商品页，详情待询':r.locked?'需登录核价':'请向商家确认'}</small>
          {r.promo&&r.until>=beijingDay()&&<small>{r.condition||'优惠'} {amount(r.promo)} · 至 {r.until}</small>}
        </div>
        <div><span>库存 {stockText(r.stock)}</span><small>交期 {leadText(r.lead)}</small></div>
        <div><a className="rw-out" href={r.url} {...external}>商品与询价 ↗</a><small>{r.state==='unread'?'本轮未核实':timeLabel(r.date)}</small></div>
      </div>
    })}
    {select&&<button className="rl-link" onClick={()=>select(g.brand+' '+g.sku)}>仅查此款 →</button>}
  </article>
}
const webText={disabled:'扩展搜索已关闭',done:'已扩展检索',unavailable:'当前 DSH 未启用网页搜索',cached:'近期已扩展检索，本次复用',sufficient:'已有可比价，未调用扩展搜索',failed:'扩展搜索未完成'}
export function ResearchResults({job,location,download,select}){
  const [more,expand]=useState(false)
  const d=job.result
  if(!d&&!job.error&&!job.old&&!job.busy)return null
  const rows=d?.rows||[]
  const groups=splitGroups(rows)
  const brands=[...new Set([d?.brand,...groups.map(g=>g.brand)].filter(Boolean))].filter(b=>brandOnly(marketChina,b,location).length).slice(0,4)
  const active=rows.filter(r=>r.state!=='unread')
  const prices=active.filter(r=>moneyOK(r.price))
  const many=groups.filter(g=>g.comparison.count>1)
  const bar=<div className="rl-ways">
    {job.busy?<button type="button" className="rl-btn" onClick={job.cancel}>停止</button>:<>
      <button type="button" className="rl-btn" onClick={()=>job.execute({rediscover:true})}>重新发现渠道</button>
      {d&&(rows.length>0||d.links.length>0)&&<button className="rl-btn" type="button" onClick={()=>exportResult(d,download)}>导出比价 CSV</button>}
      <button className="rl-link" type="button" onClick={job.clear}>收起</button>
    </>}
  </div>
  return <section className="rw-results" aria-label="国内联网调研">
    <div className="rl-line rw-rt"><div><h3>国内采购 · {d?.query||job.old?.query||job.query}</h3>
      {d&&<small><Receipt r={d.receipt}/> · {d.history.count?'复用 '+d.history.count+' 条来源 · ':''}{(d.ms/1000).toFixed(1)} 秒</small>}
    </div>{bar}</div>
    {job.busy&&<div role="status" className="rl-progress"><span/>{job.busy}…</div>}
    {job.error&&<p role="alert">{job.error}</p>}
    {!d&&job.old?.rows.length>0&&<History rows={job.old.rows} loading={!!job.busy}/>}
    {!d&&!job.busy&&job.old&&!job.old.rows.length&&!job.old.links?.length&&<p>暂无可用历史记录，可重新联网查询。</p>}
    {!d&&!job.busy&&job.old&&!!job.old.links?.length&&<div className="rl-ways"><small>上次检索的待核实线索</small>{job.old.links.map(x=><a key={x.url} {...external} href={x.url}>{x.title} ↗</a>)}</div>}
    {d&&<>
      <div className="rw-stats">{new Set(active.map(r=>r.company)).size} 家渠道 <i/> {prices.length} 条公开标价 <i/> {many.length} 组可比 <small>{webText[d.web.status]}{d.web.calls?' · '+d.web.calls+' 次搜索':''}</small></div>
      {!!groups.length&&<small>按品牌、完整货号和包装分别比价。仅使用同日公开人民币标价，未计运输、税费或机构协议价。库存和交期以商家确认为准。</small>}
      {new Set(groups.map(g=>g.brand)).size>1&&/\d/.test(d.term)&&<p className="rw-alert">多个品牌使用相近编号。请先核对品牌和商品名称。</p>}
      {!active.length&&<p className="rw-alert">本轮未核实到可用商品页。可查看下方来源或补充品牌、完整货号后重试。</p>}
      {groups.slice(0,more?32:4).map(g=><GroupOffer key={groupId(g)} g={g} select={groups.length>1?select:null}/>)}
      {groups.length>4&&<button type="button" className="rl-link" onClick={()=>expand(!more)}>{more?'收起更多规格':'查看其余 '+(groups.length-4)+' 个分组 ↓'}</button>}
      {!!brands.length&&<details className="rw-refs" open={!groups.length}><summary>品牌与国内经销联络 · {brands.length} 个品牌</summary>
        {brands.map(b=><BrandFallback key={b} query={b} location={location}/>)}
      </details>}
      {d.links.length>0&&<details className="rw-refs" open={!prices.length}><summary>补充线索 · {d.links.length} 条，未纳入比价</summary>
        {d.links.filter(l=>publicLink(l.url)).map(l=><a className="rw-lead" key={l.url} {...external} href={l.url}>{l.title} ↗<small>{l.site}</small></a>)}</details>}
      <details className="rw-refs" open={!active.length}><summary>网页核对记录与手动检索</summary>
        {d.sources.map(s=><small key={s.id}>{s.label} · {s.ok?'匹配 '+s.count+' 项':'未核实'} {s.note}</small>)}
        <div className="rl-ways">{d.entry.map(l=><a key={l.url} {...external} href={l.url}>{l.title} ↗</a>)}</div>
        <small>最多展示 32 条报价记录、8 条补充线索。已收录品牌的经销联系限于已有名录，平台卖家身份需另核。</small>
      </details>
    </>}
  </section>
}
