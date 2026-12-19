import React,{useState,useEffect,useRef} from 'react'
import {Receipt} from './warehouse-panel.jsx'
import {designFor} from './design.js'
import {keyOf} from './core.js'
import {currentBook,Purchase,ExportPurchase} from './offers.jsx'
import {priceText,stockText,leadText,modeText} from './sourcing.js'
const external={target:'_blank',rel:'noopener noreferrer',referrerPolicy:'no-referrer'}
const seconds=ms=>(ms/1000).toFixed(1)+' 秒'
const stamp=iso=>new Date(iso).toLocaleString('zh-CN',{hour12:false})
const number=n=>Number(n).toLocaleString('zh-CN')
const expired=q=>q.until&&q.until<new Date(Date.now()+28800000).toISOString().slice(0,10)
function exportRows(rows,books,download){
  download('试剂仓库-官网核对',[['产品','品牌','货号','规格','地区','币种','本次官网目录价','页面优惠','优惠截至','核对状态','时间','官网','历史快照价','快照日','索引命中（非使用次数）','文献库','检索式链接','备用说明','近邻线索','已审阅原文样例','原文说明','国内渠道','国内渠道来源','国内供货状态','采购渠道与人民币报价','标价差（CNY）','联系渠道','国内商品页及购买入口'],...rows.flatMap((p,i)=>p.packs.map(b=>{
    const q=p.current,book=books[i]
    const group=book.groups.find(g=>g.size===b.size)
    const relevant=group?.entries||[]
    const channels=[...relevant,...book.agents]
    const list=items=>[...new Set(items.filter(Boolean))].join(' | ')
    return [p.name,p.brand,p.sku,b.size,b.region,b.currency,q.price??'',expired(q)?'':q.promo??'',q.undated?'未注明，另核':q.until||'',q.note||'已核对，税费与库存另询',q.date,p.url,b.price,p.checked,p.lit.hitCount??p.lit.error,p.lit.source,p.lit.link,p.lit.note||'',p.lit.results.flatMap(r=>r.productLead?[r.productLead.url]:[]).join(' '),p.reviewed.map(r=>r.url).join(' '),[p.fact,p.referenceUrl].filter(Boolean).join(' '),list(channels.map(r=>r.company)),book.warning?.url||list(channels.map(r=>r.url)),book.warning?.scope||list(relevant.map(r=>r.company+' · 库存 '+stockText(r.stock)+' · 交期 '+leadText(r.lead)))||'待确认',list(relevant.map(r=>r.company+' · '+priceText(r)+' · '+modeText(r.state,r.reused)+' '+r.date+(r.promo?' · 活动价 '+r.promo+(r.undated?' 截止日未注明':' 至 '+r.until):''))),group?.comparison.count>1?group.comparison.spread:'',book.warning?.contact||list(channels.map(r=>r.company+' · '+r.via+' '+r.contact)),list(channels.map(r=>r.shop||r.url))]
  }))])
}
function Lit({lit}){
  const leads=lit.results.filter(r=>r.productLead)
  const checks=lit.checks
  return <div className="rl-fast-lit">
    <div className="rl-line"><strong>{lit.error?'论文待核':'检索命中 '+number(lit.hitCount)+' 篇'}</strong><a {...external} href={lit.link}>{lit.source} ↗</a></div>
    {lit.primaryLink&&<small>{lit.note} <a {...external} href={lit.primaryLink}>复查 Europe PMC ↗</a></small>}
    <small>{lit.error||'索引命中不等于产品引用数。'}{checks?' 抽查 '+checks.requested+' 篇，读到 '+checks.readable+' 篇，近邻 '+checks.nearby+' 处。':''}</small>
    {leads.map(({productLead:r})=><a key={r.pmcid} href={r.url} {...external}>{r.pmcid} · {r.section}近邻，待核 ↗</a>)}
    <details><summary>查看检索式与题录（{lit.results.length}）</summary>
      <small>{stamp(lit.checkedAt)} · {lit.query}</small>
      {lit.results.map(r=><a className="rl-paper" key={r.url} {...external} href={r.url}>{r.title} ↗<small>{[r.year,r.journal,r.pmcid,r.locationStatus].filter(Boolean).join(' · ')}</small></a>)}
      {!!lit.filtered&&<small>已略去范围外题录。</small>}
    </details>
  </div>
}
function OnlineProduct({p,i,buy,go,book}){
  const q=p.current,b=p.packs[0]
  return <article className="rl-distributor rl-check"><div className="rl-study">
    <div className="rl-line"><span className="rl-brand">P{i+1} · {p.brand}</span><button className="rl-link" onClick={()=>go(p.sku)}>{p.sku} →</button></div>
    <h3>{p.name}</h3>
    <small>{p.packs.map(x=>x.size+' · '+x.region).join(' / ')}</small>
    <div className="rl-price-block">
      {q.state==='verified'?<>
        <b>官网价 {b.currency} {number(q.price)}</b>
        {q.promo&&!expired(q)&&<small>{q.condition} {b.currency} {number(q.promo)} · {q.undated?'截止日未注明，资格待核':'至 '+q.until}</small>}
        {expired(q)&&<small>页面促销日期已过，请重新核价。</small>}
        {b.price!=null&&q.price!==b.price&&<small>本次金额与历史快照不同，请复核。</small>}
      </>:<><b>当前报价待核</b><small>{q.note}</small></>}
      <small>{stamp(q.date)} · 税费、库存另询</small>
    </div>
    <a href={p.url} {...external}>厂商原页 ↗</a>
    <p>{p.note.replace(/[^。]*[¥￥$][^。]*。?/gu,'')}</p>
    <Lit lit={p.lit}/>
    {p.fact&&<small>{p.fact} <a {...external} href={p.referenceUrl}>原文 ↗</a></small>}
    {p.reviewed.map(r=><a key={r.url} href={r.url} {...external}>已核样例 · {r.year} · {r.locator} ↗</a>)}
    </div>
    <Purchase book={book} buy={buy}/>
  </article>
}
function Result({data,go,buy,download,Materials,location}){
  const books=data.rows?.map(r=>currentBook(r,location))
  if(data.rows)return <><div className="rl-line"><small>以官网所列市场与包装为准。币种和检测口径不一致时不能直接比较单价。</small><div className="rl-ways"><button className="rl-link" onClick={()=>exportRows(data.rows,books,download)}>导出核对 CSV</button><ExportPurchase {...{books,download}}/></div></div>
    <div className="rl-distributors">{data.rows.map((p,i)=><OnlineProduct key={keyOf(p)} book={books[i]} {...{p,i,buy,go}}/>)}</div></>
  const g=data.guide
  return <div className="rl-grid rl-proposal">
    <article><span className="rl-tag">D1 · 方法参考</span><h3>{g.title}</h3>
      <a {...external} href={g.url}>{g.reference} ↗</a>
      <p>{g.finding||'用于方法背景，具体设计需结合问题核对。'}</p>
      <h4>设计草案与质控</h4><p>{g.readout}</p><p>{g.checks}</p>
      <Lit lit={data.lit}/>
    </article>
    <aside><h3>候选材料 · {g.items.length}</h3><Materials items={g.items} go={go} method={data}/></aside>
  </div>
}
export function Quick({session,rpc,products,goal,go,buy,download,Materials,location,remember,onDone}){
  const design=goal!==undefined
  const guide=design&&designFor(goal)
  const slot=design?'quickDesign':'quickProduct'
  const id=design?goal:products.map(keyOf).join('|')
  const saved=session[slot]?.id===id?session[slot]:null
  const [term,setTerm]=useState(saved?.term||guide?.terms||'')
  const [data,update]=useState(saved?.data)
  const [review,report]=useState(saved?.review)
  const [state,show]=useState('')
  const [error,alert]=useState('')
  const ref=useRef(null)
  useEffect(()=>()=>{ref.current?.abort()},[])
  if(!rpc||design&&!guide||!design&&!products.length)return null
  const execute=async(op,refresh=false)=>{
    if(ref.current)return
    const ai=op==='synthesize'
    const input=ai||op==='retryPurchase'?{op,ticket:data.ticket}:design?{op:'design',goal,term:term.trim(),refresh}:{op:'products',keys:products.slice(0,4).map(keyOf),refresh}
    const ctrl=new AbortController()
    ref.current=ctrl
    show(op);alert('')
    const save=(d,r)=>{session[slot]={id,data:d,review:r,term};update(d);report(r)}
    if(ai)save(data,{pending:true,problem:'综合请求已发出，切换页面后不会重复调用。'})
    try{
      const value=await rpc(input,ctrl.signal)
      if(!ctrl.signal.aborted){
        if(!ai&&value.rows){remember?.(value.rows);onDone?.()}
        save(ai?data:value,ai?value:null)
      }
    }catch(e){
      if(!ctrl.signal.aborted){
        if(ai)save(data,{problem:e.message||'综合未完成，可能已经计费。'})
        else alert(e.message||'未能核对，稍后可手动重试。')
      }
    }finally{if(ctrl===ref.current){ref.current=null;show('')}}
  }
  const cancel=()=>{
    ref.current?.abort()
    ref.current=null
    if(state==='synthesize'){
      const info={problem:'已请求停止。已发出的调用可能计费，未自动重试。'}
      report(info);session[slot]={id,data,review:info,term}
    }else alert('已停止本轮联网核对。')
    show('')
  }
  return <section className="rl-quick">
    <div className="rl-quick-bar">
      <div>
      {design?<label><small>公开检索词 · 仅发送这些词至 Europe PMC，慢时也查询 NCBI PMC</small><input maxLength={110} aria-label="公开检索词" value={term} disabled={!!state} onChange={e=>{setTerm(e.target.value);delete session[slot];update(null);report(null);alert('')}}/></label>:
        <><strong>国内比价、官网与论文 · {products.slice(0,4).map(p=>p.sku).join(' / ')}</strong><small>核对精选货号的商品页和论文，回车会同时搜索国内其他渠道。{products.length>4?'先列前 4 款，点具体产品可单独核对。':''}</small></>}
      </div>
      {state?<button className="rl-btn" onClick={cancel}>停止</button>:<>
        <button type="button" data-evidence={design?undefined:'products'} className={'rl-btn '+(data?'':'rl-fill')} disabled={design&&!term.trim()} onClick={()=>execute('evidence',!!data)}>{data?'刷新证据':design?'查文献与清单':'联网核对'} · 0 token</button>
        {data&&<button type="button" className="rl-link" onClick={()=>{update(null);report(null);delete session[slot]}}>收起</button>}
      </>}
    </div>
    {state&&<div className="rl-progress" role="status"><span/>{state==='synthesize'?'正在用 DSH 默认模型综合一次…':state==='retryPurchase'?'仅核对上轮未读到的国内报价，不重查论文…':'正在读取公开资料，不调用模型…'}</div>}
    {error&&<p role="alert">{error}</p>}
    {!design&&!state&&!review&&data?.retryCount>0&&<div className="rl-line rl-retry">
      <small>{data.retryCount} 项国内报价来源未完整核实。只重读缺项所在页面，保留其他来源和论文的原时间。</small>
      <button className="rl-btn" type="button" onClick={()=>execute('retryPurchase')}>只补查缺项 · 0 token</button>
    </div>}
    {data&&<div className="rl-results">
      {data.receipts?.length>0&&<small><Receipt r={data.receipts.find(r=>r.state!=='saved')||data.receipts[0]}/></small>}
      <div className="rl-line"><small className="rl-meter">资料查询 {seconds(data.ms)} · {review?'查询未使用模型':'模型 0 次 · 0 token'}{data.reused?' · 复用 '+data.reused+' 项已有资料':''}</small>
        {!review&&!state&&<button className="rl-btn rl-fill" onClick={()=>execute('synthesize')}>用现有模型综合 1 次</button>}
      </div>
      {!review&&<small>可选 · {data.model} {data.effort} · 仅发送{design?'本次目标和':''}证据摘要，输出上限 4,096 token，按模型计费。对话深入调研另计。</small>}
      {review&&!state&&<section className="rl-review" aria-live="polite">
        <h4>{review.answer?'模型综合建议':'综合状态'}<span>{review.model} {review.effort}</span></h4>
        <p>{review.answer||review.problem}</p>
        {!review.pending&&<small className="rl-meter">{review.requests??'—'} 次模型调用 · {review.ms!=null&&'模型 '+seconds(review.ms)+' · 两阶段共 '+seconds(data.ms+review.ms)+' · '}{review.usage?'合计 '+number(review.usage.total)+' token，未缓存输入 '+number(review.usage.input)+'，缓存读 '+number(review.usage.cache)+'，缓存写 '+number(review.usage.write)+'，输出 '+number(review.usage.output):'模型用量未返回'}</small>}
      </section>}
      <Result {...{data,go,buy,download,Materials,location}}/>
    </div>}
  </section>
}
