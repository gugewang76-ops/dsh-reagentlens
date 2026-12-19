import {AntibodyPanel} from './antibody-panel.jsx'
import {NetworkOption,Recent,ResearchResults,useResearch,useShelf} from './warehouse-panel.jsx'
import extraCSS from './warehouse.css'
import {Quick} from './quick.jsx'
import {quickSearch} from './fastsearch.js'
import {Procurement} from './procurement.jsx'
import {Purchase,Delivery,BrandFallback,ExportPurchase,currentBook,shortPrice,marketChina} from './offers.jsx'
import {findItems,brandMatch,orderedVariant} from './china.js'
import {compareReports,publicSellerPage} from './reports.js'
import {receiptProduct} from './sourcing.js'
import {designFor} from './design.js'
import React,{useState,useRef,useEffect} from 'react'
import catalog from './catalog.json'
import evidence from './evidence.json'
import baseCSS from './ui.css'
import {keyOf,trace,materialInfo,unitCost,csv,papers,paperQuery,restricted,unavailable} from './core.js'

const css=baseCSS+'\n'+extraCSS
const ids = [...new Set(catalog.map(p=>p.kind))]
const regions = {CN:'中国大陆',JP:'日本',US:'美国',GLOBAL:'全球'}
const applications = [...new Set(catalog.flatMap(p=>p.applications))]
const examples=['23225','Micro BCA','BCA','GAPDH','β-actin','ATP','咖啡因','蛋白酶抑制剂','吸头']
const goals=['用 BCA 比较两组样本的总蛋白浓度','用 WB 比较两组的目标蛋白表达','用 ATP 发光信号评估细胞活力','用酶标仪比较两个品牌牛奶的总蛋白含量，评估乳糖等基质干扰']
export const init=()=>({tab:4,extended:true,abQuery:'',query:'',kind:'',region:'',app:'',selected:'',compare:[],goal:'',guide:null})
const price=b=>b.price==null?'需询价':new Intl.NumberFormat('zh-CN',{style:'currency',currency:b.currency,minimumFractionDigits:0,maximumFractionDigits:2}).format(b.price)
const regionName=b=>regions[b.region]||b.region
const useRecords=p=>trace(p,evidence)
const external = {target:'_blank',rel:'noopener noreferrer',referrerPolicy:'no-referrer'}
const bounds='只读一次技能，独立项尽量同批并发。每页只提取与目标直接相关的价格行、题录或证据句，最多 450 字，不输出整页，不重复打印旧结果。已核实的部分无需重查。仅使用试剂仓库和 DSH 自带联网工具，不运行终端或保存文件。默认最多 2 次网页搜索、4 个网页、2 次论文检索，达到后即汇报，失败或无法核实的部分请标待核。'
const productPrompt=(q,region,app,role,area)=>'请使用 reagentlens 技能为我调研科研试剂。检索对象为 '+JSON.stringify(q)+'，地区为'+(regions[region]||'中国大陆优先，其他地区单列')+'，应用为'+(app||'未指定')+(role?'。清单用途为 '+JSON.stringify(role):'')+(area?'。用 province、city、customer 筛选国内经销商，范围为 '+area+'。请勿把客户及收货地发给供应商':'')+'。'+bounds+'先调用 reagent_lookup，对任何公开名称或完整货号都设置 verify=true 与 domestic=true，先看 warehouse 字段，已查过的来源不重复搜索。若需要按抗体克隆、图像、引用比较，使用 antibody=true 且省略 verify，提供国内渠道并标注证据等级。有货号时 query 只填货号，manufacturer 填厂商简称，literature 设为 true。联网核对品牌官网，默认比较两个品牌，若指定单款只查该款。列出规格、货号、地区、标价与日期、适用场景和兼容性，附官网及原文出处。每款同步列国内代理、公开电话或邮箱、商品链接、人民币报价、库存和交期，未知项标待确认。同款同规格标价直接比价。区分询价、关键词命中、同段线索、厂商声明与论文确切使用。已由试剂仓库核对的商品直接展示，只对字段缺口查中国区产品页及国内卖家，补查到的货号和包装一致的资料用 reagent_quotes 填入销售单位、联络、报价依据和交期后简要汇总。'
const designPrompt=q=>'请使用 reagentlens 技能，围绕下述常规研究目标设计实验。'+bounds+'设计用 reagent_lookup 的 literature 功能按简短英文关键词检索，核实一到两篇原始论文或方法指南。写明假设、对照和分组、重复与分析、适用范围和证据局限。区分文献依据与模型建议。最后必须调用 reagent_list 生成可点击的试剂耗材清单，名称只填短通用名或货号，备注填入用途。论文只列商品名时，不可把匹配的候选货号说成论文同款。目标为 '+JSON.stringify(q)
export function Icon({size=20}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" aria-hidden="true"><path d="m3 7 9-5 9 5v10l-9 5-9-5Z"/><path d="m8 8 4 4 4-4m-4 4v5M6 9l2 2m10-2-2 2"/></svg>
}
export function download(name,rows){
  const blob = new Blob([csv(rows)],{type:'text/csv;charset=utf-8'})
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function exportProducts(rows) {
  download('试剂仓库-选型对比',[['品名','品牌','货号','RRID','规格','地区','目录价','币种','折算单价','官网核对日期','官网','应用','备注','原文样例','原文定位'],...rows.flatMap(p=>p.packs.map(b=>[p.name,p.brand,p.sku,p.rrid,b.size,regionName(b),b.price??'需询价',b.currency,unitCost(b),p.checked,p.url,p.applications.join('、'),p.note,useRecords(p).map(r=>r.url).join(' '),useRecords(p).map(r=>r.locator).join(' | ')]))])
}
export function Materials({items,go,method}){
  const materialRows=items.map(i=>materialInfo(i,catalog))
  const columns=method?['方法草案','方法来源（不代表候选货号）','参考原文','查阅数据库','检索式链接','查阅时间']:[]
  const facts=method?[method.guide.title,method.guide.reference,method.guide.url,method.lit.source,method.lit.link,method.lit.checkedAt]:[]
  return <div className="rl-items">
    {materialRows.some(i=>i.candidate)&&<small>清单中的货号是选型候选。请在原文中核对货号，产品名称相同仍可能有多种规格。</small>}
    {materialRows.map(({name,role,candidate,product},i)=><button key={i} type="button" onClick={()=>go(name,role)}>
      <b>{String(i+1).padStart(2,'0')}</b><span><strong>{candidate?'候选 · ':''}{name}{product?' · '+product:''}</strong><small>{role}</small></span><em>调研 →</em>
    </button>)}
    <button type="button" className="rl-btn" onClick={()=>download('试剂仓库-材料清单',[['材料','用途','候选产品','证据范围','厂商页面',...columns],...materialRows.map(i=>[i.name,i.role,i.product,i.scope,i.source,...facts])])}>导出清单 CSV</button></div>
}
function Filters({value,options,label,onChange}){
  return <select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}><option value="">{label}</option>{options.map(i=><option key={i} value={i}>{regions[i]||i}</option>)}</select>
}
function Article({r}){
  return <a className="rl-paper" href={r.url} {...external}><strong>{r.title} ↗</strong><small>{[r.journal,r.year,r.locator].filter(Boolean).join(' · ')}</small></a>
}
function Literature({p,query,rpc}){
  const [status,setStatus]=useState(null)
  const ref=useRef(null)
  useEffect(()=>()=>ref.current?.abort(),[])
  const load=async()=>{
    const ctrl=new AbortController()
    ref.current=ctrl
    setStatus('loading')
    try{
      // Never relay an arbitrary free-text topic to a second public index.
      const data=p&&rpc?await rpc({op:'literature',key:keyOf(p),refresh:!!status},ctrl.signal)
        :p?await quickSearch(query,p,ctrl.signal):await papers(query,p,ctrl.signal)
      if(data.error||!Number.isSafeInteger(data.hitCount)||data.hitCount<0||!Array.isArray(data.results))throw Error('Invalid response')
      if(!ctrl.signal.aborted)setStatus({...data,results:data.results.filter(r=>!restricted(r.title))})
    }catch{if(!ctrl.signal.aborted)setStatus('failed')}
  }
  const term=paperQuery(query,p)
  return <section className="rl-lit">
    <h4>相关论文 <span>{status?.source||(p&&!status?.results?'Europe PMC / NCBI PMC':'Europe PMC')}</span></h4>
    <small>{p?'检索方法段的品牌与货号'+(p.rrid?'，或全文 RRID':''):'按关键词检索论文'}。仅在点击后发送公开检索词。</small>
    <button type="button" className="rl-btn" onClick={load} disabled={status==='loading'}>{status==='loading'?'正在检索…':status?'重新检索':'联网查论文'}</button>
    {status==='failed'&&<p role="alert">{p?"暂未取得两库的有效结果。":"暂未取得 Europe PMC 的有效结果。"}不能据此判断没有论文。<a href={'https://europepmc.org/search?query='+encodeURIComponent(term)} {...external}>打开原站查询 ↗</a></p>}
    {status?.results&&<div aria-live="polite"><p>索引命中 {status.hitCount.toLocaleString()} 条 · 显示 {status.results.length} 条待核题录{status.reused?' · 复用近期结果':''}</p>{status.note&&<small>{status.note}</small>}<small>命中数不能当作产品引用次数。{status.hitCount===0?' 请核对英文名或按货号查找。':''}</small><details><summary>查看检索式</summary><small>{status.query}</small><a {...external} href={status.link||'https://europepmc.org/search?query='+encodeURIComponent(term)}>打开检索页 ↗</a></details>{status.results.map(r=><Article key={r.url} r={r}/>)}</div>}
  </section>
}
function Pack({b}){
  return <div className="rl-pack"><span>{b.size}<small>{regionName(b)} · {b.currency}</small></span><span><strong>{price(b)}</strong><small>{unitCost(b)}</small></span></div>
}
function Detail({p,toggle,chosen,buy,rpc,book,compact}){
  const refs=useRecords(p)
  return <aside className="rl-detail" aria-label="产品详情"><div className="rl-product-head">
    <div className="rl-line"><div className="rl-brand">{p.brand}</div><code>{p.sku}</code></div>
    <h3>{p.name}</h3>
    <div className="rl-wrap">{p.applications.map(x=><span key={x} className="rl-tag">{x}</span>)}{p.rrid&&<span className="rl-tag">RRID: {p.rrid}</span>}</div>
    <div className="rl-actions"><a className="rl-btn rl-fill" href={p.url} {...external}>厂商官网 ↗</a><button className="rl-btn" aria-pressed={chosen} onClick={toggle}>{chosen?'✓ 已加入对比':'＋ 加入对比'}</button></div>
    </div><Purchase book={book} {...{buy,download,compact}}/><div className="rl-facts">
    <section><h4>官网目录价 <span>查于 {p.checked}</span></h4>
    {p.packs.map((b,i)=><Pack key={i} b={b}/>)}
    <small>历史快照。库存、优惠、税费及运费以厂商确认为准。</small></section>
    <section><h4>适用场景与选型</h4><p>{p.note.replace(/[^。]*[¥￥$][^。]*。?/gu,'')||'核实目录中的包装、产品线和样品兼容性。'}</p></section>
    <section><h4>原文使用记录 <span>{refs.length?'已定位 '+refs.length+' 篇样例':'尚未收录'}</span></h4>
    {refs.length?refs.map(r=><Article key={r.url} r={r}/>):<small>当前快照中暂无同品牌、同货号的原文样例。</small>}</section>
    <Literature rpc={rpc} p={p} query={p.sku}/></div>
  </aside>
}
function Compare({rows,toggle,back,books,buy,location,patch}){
  if (!rows.length) return <div className="rl-empty"><h3>还没有加入对比的产品</h3><p>在产品详情中选择“加入对比”，即可并排核对报价和使用证据。</p><button className="rl-btn rl-fill" onClick={back}>去查试剂</button></div>
  return <><div className="rl-line rl-section"><h3>选型对比 · {rows.length}</h3><div className="rl-ways"><button className="rl-btn rl-fill" onClick={()=>exportProducts(rows)}>导出对比 CSV</button><ExportPurchase {...{books,download}}/></div></div>
    <Delivery {...{location,patch}}/>
    <p>展示所选产品全部包装。只比较同地区、同币种和相同用途的同类规格，注意纯度、浓度与计量口径。</p>
    <div className="rl-table"><table><thead><tr><th>产品 / 官网</th><th>品牌 · 货号</th><th>规格与目录价</th><th>国内渠道与比价</th><th>应用与差异</th><th>原文样例</th><th></th></tr></thead><tbody>
    {rows.map((p,i)=><tr key={keyOf(p)}><td><a {...external} href={p.url}>{p.name} ↗</a><small>{p.checked}</small></td><td>{p.brand}<small>{p.sku}</small></td><td>{p.packs.map((b,i)=><Pack key={i} b={b}/>)}</td><td className="rl-buycell"><Purchase book={books[i]} buy={buy} compact/></td><td>{p.applications.join(' · ')}<small>{p.note}</small></td><td>{useRecords(p).map(r=><a key={r.url} {...external} href={r.url}>{r.year} ↗</a>)}{!useRecords(p).length&&'待查'}</td><td><button className="rl-link" onClick={()=>toggle(p)}>移除</button></td></tr>)}
    </tbody></table></div></>
}

export function Panel({session,compose,rpc}){
  const [s,set]=useState(()=>session.current)
  const [draft,setDraft]=useState('')
  const [quickVersion,bump]=useState(0)
  const {shelf,reload,checking}=useShelf(rpc,session)
  const patch=change=>{ session.current={...session.current,...change};set(session.current);setDraft('') }
  const go=(query,role='')=>{patch({tab:0,query,role,selected:'',kind:'',region:'',app:''});if(root.current)root.current.scrollTop=0}
  const picked=catalog.filter(p=>s.compare.includes(keyOf(p)))
  const toggle=p=>patch({compare:s.compare.includes(keyOf(p))?s.compare.filter(x=>x!==keyOf(p)):[...s.compare,keyOf(p)]})
  const location={province:s.province||'',city:s.city||'',customer:s.buyer||'',order:orderedVariant(s.query)}
  const buyerArea=[s.province,s.city,s.buyer].filter(Boolean).join(' · ')
  const [checks,setChecks]=useState(()=>session.checked||{})
  const remember=rows=>{
    const next={...session.checked}
    for(const p of rows)next[keyOf(p)]={current:p.current,market:p.market}
    session.checked=next;setChecks(next)
  }
  const asBook=p=>currentBook({...p,...checks[keyOf(p)]},location)
  const results=findItems(catalog,s.query,s.kind,s.region,s.app)
  const books=new Map(results.map(p=>[keyOf(p),asBook(p)]))
  const current=results.find(p=>keyOf(p)===s.selected)||results[0]
  const buy=query=>{patch({tab:3,chinaQuery:query,sourceType:''});if(root.current)root.current.scrollTop=0}
  const ask=q=>{ setDraft(q); if(compose)compose(q) }
  const q=s.query.trim()
  const extended=s.extended!==false
  const setExtended=value=>patch({extended:value})
  const job=useResearch({rpc,session,query:s.tab===0?q:'',extended,onDone:reload,onCatalog:(data,receipt)=>{
    session.quickProduct={id:data.rows.map(keyOf).join('|'),data:{...data,receipts:[receipt]}}
    remember(data.rows);bump(v=>v+1)
  }})
  const submitFrom=(query,action)=>{
    patch({tab:0,query,selected:'',role:'',kind:'',region:'',app:'',marketAction:rpc?action:''})
    if(root.current)root.current.scrollTop=0
  }
  const buyAb=r=>submitFrom([r.brand,r.sku].filter(Boolean).join(' '),'search')
  useEffect(()=>{
    if(s.tab!==0||!q||!s.marketAction||!rpc)return
    const action=s.marketAction
    patch({marketAction:''})
    job.execute({onlyHistory:action==='history'})
  },[s.tab,q,s.marketAction])
  const guide=s.guide
  const bad=restricted(s.tab===0?q:s.goal)
  const draftBox=draft&&<section className="rl-draft"><strong>{compose?'若未跳转，请先在 DSH 选择工作区，再发送下方草稿':'在已安装插件的 DSH 对话中发送以下内容'}</strong><textarea aria-label="对话草稿" readOnly onFocus={e=>e.target.select()} value={draft}/></section>
  const hint=compose?'深入调研将创建对话草稿，发送后可能多次调用模型。':'独立预览 · 目录和采购渠道可离线查询。联网综合需安装到 DSH。'
  const detail=useRef(null)
  const root=useRef(null)
  useEffect(()=>{if(detail.current)detail.current.scrollTop=0},[q,s.province,s.buyer,s.city])
  const select=p=>{
    patch({selected:keyOf(p)})
    requestAnimationFrame(()=>{
      if(root.current?.offsetWidth<780)detail.current?.scrollIntoView({block:'start'})
      else if(detail.current) detail.current.scrollTop=0
    })
  }
  return <div className="rl" ref={root}><style>{css}</style><div className="rl-body">
    <header className="rl-head">
      <div className="rl-logo"><i><Icon size={24}/></i><div>试剂仓库 <small>Reagent Warehouse</small></div></div>
      <nav>{[[4,'抗体专区'],[0,'查试剂'],[1,'实验设计'],[2,'对比清单'],[3,'国内采购']].map(([i,x])=><button key={i} aria-pressed={i===s.tab} onClick={()=>{patch({tab:i});root.current.scrollTop=0}}>{x}{i===2&&<b>{picked.length}</b>}</button>)}</nav>
      {rpc&&<Recent shelf={shelf} checking={checking} refresh={()=>reload(true)} onSelect={x=>{if(x.mode==='antibody'){patch({tab:4,abQuery:x.query,abSelected:'',abFilters:{},abHistory:true});if(root.current)root.current.scrollTop=0}else submitFrom(x.query,'history')}}/>}
    </header>
    {s.tab===4?<AntibodyPanel {...{session,s,patch,rpc,buy:buyAb,download,extended,setExtended,onDone:reload,location}}/>:s.tab===3?<Procurement {...{s,patch,go,download}}/>:s.tab===0?<><div className="rl-intro">
      <div className="rl-line"><h2>查找试剂与耗材</h2><small>支持目录外名称和货号 · {catalog.length} 款精选产品</small></div>
      <form className="rl-search" onSubmit={e=>{e.preventDefault();if(!bad){
          if(rpc&&q)job.execute()
          else if(current)select(current)
        }}}>
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m16 16 6 6"/></svg>
        <input aria-label="查找试剂" maxLength={125} value={s.query} placeholder="名称、靶点、货号、CAS、RRID" onChange={e=>patch({query:e.target.value,selected:'',role:''})}/>
        {q&&<button type="button" aria-label="清空" className="rl-link" onClick={()=>go('')}>清空</button>}
        {rpc&&<button className="rl-btn rl-fill" type="submit" disabled={bad||!q||!!job.busy}>{job.busy?'调研中…':'联网调研'}</button>}
        <button className="rl-btn" type="button" disabled={bad||!q&&!current} onClick={()=>ask(productPrompt(q||(current?current.brand+' '+current.sku+' '+current.name:'常规试剂'),s.region,s.app,s.role,buyerArea))}>{compose?'DSH 深入调研 ↗':'生成调研词'}</button>
      </form>
      {rpc&&<div className="ab-under"><NetworkOption checked={extended} change={setExtended}/><small>提交后先查库，再刷新商家。仅填写公开产品信息。</small></div>}
      <div className="rl-examples"><small>试试</small>{examples.map(n=><button key={n} className="rl-chip" aria-pressed={s.query===n} onClick={()=>go(n)}>{n}</button>)}</div>
      {s.role&&<p>清单用途 · {s.role}</p>}
      <div className="rl-line"><small>{hint}</small>{q&&!bad&&<button type="button" className="rl-link" onClick={()=>buy(q)}>查国内采购 →</button>}</div>
      {draftBox}
    </div>
    <div className="rl-filters">
      <Filters value={s.kind} label="全部类别" options={ids} onChange={kind=>patch({kind,selected:''})}/>
      <Filters value={s.app} label="全部应用" options={applications} onChange={app=>patch({app,selected:''})}/>
      <Filters value={s.region} label="官网市场" options={[...new Set(catalog.flatMap(p=>p.packs.map(x=>x.region)))]} onChange={region=>patch({region,selected:''})}/>
      {(s.kind||s.app||s.region)&&<button className="rl-link" onClick={()=>go(q)}>重置筛选</button>}
      <small aria-live="polite">{results.length} 项匹配</small>
    </div>
    {!bad&&!!(q||s.selected)&&<Delivery {...{location,patch}}/>}
    {q&&!bad&&rpc&&<ResearchResults key={q} job={job} location={location} download={download} select={query=>submitFrom(query,'search')}/>}
    {current&&!bad&&(q||s.selected)&&<Quick onDone={reload} key={'p'+[q,s.selected,s.region,s.kind,s.app,quickVersion].join('|')} products={s.selected?[current]:results} {...{session,rpc,go,buy,download,Materials,location,remember}}/>}
    {current?<div className={results.length===1?'rl-grid rl-exact':'rl-grid'}>
      <div className="rl-list"><div className="rl-labels"><span>产品 / 品牌与货号</span><span>首个包装 · 快照价</span></div>
      <div className="rl-rows">{results.map(p=><button key={keyOf(p)} className="rl-row" aria-pressed={keyOf(current)===keyOf(p)} onClick={()=>select(p)}>
        <span><strong>{p.name}</strong><small>{p.brand} · {p.sku}{s.compare.includes(keyOf(p))?' · 已选':''}</small><small className="rl-cnline">{shortPrice(books.get(keyOf(p)))}</small></span>
        <span><strong>{price(p.packs[0])}</strong><small>{p.packs[0].size}{p.packs.length>1?' 等 '+p.packs.length+' 种':''}</small></span>
      </button>)}</div></div>
      <div className="rl-side" ref={detail}><Detail key={keyOf(current)} book={books.get(keyOf(current))} compact={!q&&!s.selected} rpc={rpc} buy={buy} p={current} chosen={s.compare.includes(keyOf(current))} toggle={()=>toggle(current)}/></div>
    </div>:<div className="rl-empty">{bad?<p>{unavailable}</p>:<>
      <h3>{job.result?'更多核对渠道':rpc?'可直接联网查询该产品':'该产品不在当前快照中'}</h3>
      {q&&<BrandFallback query={q} location={location}/>}
      <p>品牌与完整货号有助于区分同名商品。可在下方查经销联络或补查论文。</p>
      {q&&<button className="rl-btn rl-fill" onClick={()=>buy(q)}>国内渠道查询 · 0 token</button>}
      {q&&<button className="rl-btn" onClick={()=>ask(productPrompt(q,s.region,s.app,s.role,buyerArea))}>{compose?'继续在 DSH 调研 ↗':'准备调研草稿'}</button>}
      {q&&<Literature key={q} query={q}/>}</>}</div>}</>:s.tab===1?<div className="rl-plan">
      <h2>从实验目标出发</h2>
      <p>填写研究问题、样本和比较指标。先查公开文献，再按需用一次模型综合。其他目标可用 DSH 文献设计。</p>
      <textarea aria-label="实验目标" maxLength={800} placeholder={goals[0]} value={s.goal} onChange={e=>patch({goal:e.target.value,guide:null})}/>
      <div className="rl-examples">{goals.map((g,i)=><button key={g} className="rl-chip" onClick={()=>patch({goal:g,guide:designFor(g)})}>{['BCA 蛋白定量','WB 表达比较','ATP 细胞活力','牛奶蛋白比较'][i]}</button>)}</div>
      {!bad&&s.goal.trim()&&<Quick key={'d'+s.goal} goal={s.goal} {...{session,rpc,go,buy,download,Materials}}/>}
      <div className="rl-actions"><button className="rl-btn" disabled={!s.goal.trim()||bad} onClick={()=>patch({guide:designFor(s.goal)||false})}>生成设计草案</button>
        <button className="rl-btn" disabled={!s.goal.trim()||bad} onClick={()=>ask(designPrompt(s.goal))}>{compose?'DSH 文献设计 ↗':'生成设计提示词'}</button>
      </div>
      <small>{bad?unavailable:hint}</small>{draftBox}
      {guide===false&&<p role="status">本地支持上方示例中的常规分析。请使用 DSH 文献设计，按具体目标生成清单。</p>}
      {guide&&<div className="rl-grid rl-proposal rl-draft-only">
        <article><span className="rl-tag">方法参考 · 本地草案</span><h3>{guide.title}</h3>
        <h4>主要指标与分析</h4><p>{guide.readout}</p>
        <h4>对照与质量检查</h4><p>{guide.checks}</p>
        <a href={guide.url} {...external}>{guide.reference} ↗</a><small>文献用于方法背景。分组建议及清单属于设计草案。</small></article>
        <aside><h3>试剂耗材 · {guide.items.length}</h3><small>点击名称进入产品调研</small><Materials items={guide.items} go={go}/></aside>
      </div>}
    </div>:<Compare rows={picked} books={picked.map(asBook)} {...{buy,location,patch}} toggle={toggle} back={()=>patch({tab:0})}/>}
    <footer>仅供科研选型 · 本次对比保存在页面内存中，刷新前请导出。{compose?' DSH 对话和网络请求遵循当前环境设置。':''}</footer>
  </div></div>
}

export function SheetRow({block,onPick}){
  if(!block || !('kind' in block)) return <div>正在整理试剂清单…</div>
  if(block.kind==='ab-results'||block.kind==='open-results'){
    const ab=block.kind==='ab-results'
    return <div className="rl rl-card"><style>{css}</style><div className="rl-line">
      <strong>试剂仓库 · {block.query}</strong>
      <button type="button" className="rl-btn" onClick={()=>onPick(block.query,'对话调研',ab?'antibody':'history')}>{ab?'抗体图像与文献':'查看国内报价记录'} →</button>
    </div></div>
  }
  if(block.kind==='cn-routes'){
    if(block.subject)return <div className="rl rl-card"><style>{css}</style><BrandFallback query={block.subject} location={block.location}/></div>
    const books=block.list.flatMap(item=>{
      const p=catalog.find(p=>p.sku===item.sku&&p.brand===item.brand)
      const verified=p&&receiptProduct(item,p,marketChina)
      return verified?[currentBook(verified,block.location)]:[]
    })
    if(!books.length)return null
    return <div className="rl rl-card rl-chat-market"><style>{css}</style>
      <div className="rl-line"><h3>试剂仓库 · 国内采购</h3><ExportPurchase {...{books,download}}/></div>
      <small>{[block.location.province,block.location.city,block.location.customer].filter(Boolean).join(' · ')||'全国'} · 对话查阅时的页面记录，按核对时间查看。</small>
      {books.map(b=><div key={keyOf(b)}>
        <button className="rl-link" onClick={()=>onPick(b.sku,'对话中的采购核对')}>{b.brand} · {b.sku} · {b.name} →</button>
        <Purchase book={b}/>
      </div>)}
    </div>
  }
  if(block.kind==='product-leads')return <div className="rl rl-card"><style>{css}</style>
    <h3>论文原文线索</h3>
    <small>方法段或表格里有相邻的厂商词和货号。请打开原文查找货号，确认具体产品与用途。</small>
    {block.leads.map(item=><a className="rl-paper" key={item.pmcid} href={'https://pmc.ncbi.nlm.nih.gov/articles/'+item.pmcid+'/'} {...external}>
      <strong>{item.brand} · {item.sku}</strong>
      <span>{item.pmcid} · {item.section} ↗</span>
    </a>)}
  </div>
  if(block.isError) return <div>清单未生成，请核对材料名称。</div>
  try{
    const data=JSON.parse(block.content.filter(x=>x.type==='text').map(x=>x.text).join(''))
    if(Array.isArray(data.offers)&&data.offers.length>0&&data.offers.every(o=>o&&typeof o==='object'&&Object.values(o).every(v=>v==null||typeof v==='string'||typeof v==='number'))){
      const offers=compareReports(data.offers.slice(0,16))
      const linked=new Map(),other=new Set()
      for(const o of offers){
        if(![o.sku,o.brand,o.name].every(t=>typeof t==='string')||restricted([o.name,o.sku,o.brand,o.note,o.seller].join(' ')))continue
        const p=catalog.find(p=>p.sku.toLowerCase()===o.sku.toLowerCase()&&brandMatch(p,o.brand))
        if(block.covered?.includes(p?keyOf(p):o.brand))continue
        if(p)linked.set(keyOf(p),currentBook(p,{}))
        else if(o.brand.length<=80)other.add(o.brand)
      }
      const exportRows=()=>download('试剂仓库-联网调研',[['名称','品牌','货号','规格','地区','价格','币种','查阅日','来源（模型整理，需复核）','应用与注意项','销售单位','企业联络','库存','交期','报价类型','同组最低人民币标价（对话补查）','比最低高（元）'],...offers.map(o=>[o.name,o.brand,o.sku,o.size,o.region,o.price??'需询价',o.currency,o.date,o.source,o.note,o.seller,o.contact,o.stock,o.lead,o.basis,o.groupMin,o.difference])])
      return <div className="rl rl-card rl-quotes"><style>{css}</style><h3>对话补查报价 · {offers.length} 项</h3>
        <small>模型整理，来源待复核。仅比较同日、同品牌货号和包装的人民币公开标价。与程序核价分列。</small>
        {offers.map((o,i)=><div className="rl-seller" key={i}>
          <div className="rl-seller-top"><strong>{o.brand} · {o.sku} · {o.size}</strong>
            <b>{o.price==null?'需询价':o.currency+' '+o.price}</b></div>
          <small>{o.name} · {o.region}　{o.basis}</small>
          {o.seller&&<><strong>{o.seller}</strong><small>联络　{o.contact||'待确认'}</small><small>库存　{o.stock||'待确认'}　交期　{o.lead||'待确认'}</small></>}
          {o.n>1&&<div className="rl-breakdown">{o.n} 家补查 · {o.difference===0?'本组最低标价':'比最低高 ¥'+o.difference} · 待复核</div>}
          <small>{o.note}</small><small>{o.date} · {o.domain}</small>
          {publicSellerPage(o.source)?<a {...external} href={publicSellerPage(o.source)}>查看商品页 · {new URL(o.source).hostname} ↗</a>:<small className="rl-plainurl">商品页　{o.source}</small>}
        </div>)}
        <button type="button" className="rl-btn" onClick={exportRows}>导出调研 CSV</button>
        {[...linked.values()].map(b=><div key={keyOf(b)}><button className="rl-link" onClick={()=>onPick(b.sku,'国内采购')}>{b.sku} · 联网核对 →</button><Purchase book={b}/></div>)}
        {[...other].slice(0,4).map(b=><BrandFallback key={b} query={b} location={{}}/>)}
      </div>
    }
    if(!Array.isArray(data.items)||typeof data.title!=='string'||data.items.some(x=>typeof x?.name!=='string'||typeof x?.role!=='string'))throw Error()
    return <div className="rl rl-card"><style>{css}</style><h3>{data.title}</h3><small>试剂仓库 · 点击材料名称开始调研</small><Materials items={data.items} go={onPick}/></div>
  }catch{return <div>无法解析清单，请参阅对话中的文字版。</div>}
}
