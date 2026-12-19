import {AntibodyDirectory} from './offers.jsx'
import React,{useEffect,useState,useRef} from 'react'
import atlas from './atlas-cards.json'
import market from './brand-cards.json'
import {lowest,priceMark,storeCaption,SearchNote,QuoteBox,CitationNote} from './ab-results.jsx'
import {officialCount,priceRows} from './ab-evidence.js'
import {abSearch,abProduct,applicationList,mergeProfiles,applicationMatches,citedCount as evidence,imageFits,profileKey,normalizeProfile,displayTarget,speciesLabels,appLabels,clonality,grading} from './antibodies.js'
import {registrationLink,sourceLabel,sellerLabel} from './ab-providers.js'
import {paperQuery} from './core.js'
import {publicTerm,privateOrRisk} from './warehouse-data.js'
import {SearchIcon,Receipt,NetworkOption,ResearchResults,external,timeLabel,useResearch} from './warehouse-panel.jsx'

const base=[...atlas,...market].map(normalizeProfile).filter(Boolean)
const pick=['SOX2','HNRNPA1','GAPDH','β-Actin','Ki-67','p53','EGFR','HER2']
const credited=p=>['atlas','reviewed','vendor'].includes(p.kind)
const dateLabel=v=>new Date(v).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})
const verifiedCount=r=>r.images.filter(x=>['Enhanced','Supported','Approved'].includes(x.grade)).length
const score=r=>Math.min(evidence(r),10)*3+verifiedCount(r)*6+Number(!!r.rrid)+Number(!!r.clone)+Number(!!officialCount(r))*28+Number(!!lowest(r))*22+Number(!!r.store&&!r.store.merchant)*10
const appsOf=r=>applicationList(r).map(x=>appLabels[x]||x).join(' · ')||'待核对'
const speciesOf=r=>r.species.map(x=>speciesLabels[x]||x).join('、')||'待核对'
const hostOf=r=>speciesLabels[r.host]||r.host||'待核对'
const blurb=r=>[hostOf(r),clonality[r.clonality]].filter(Boolean).join(' · ')
const category={vendor:'原厂列出的引用',atlas:'HPA 列出的引用',reviewed:'已核对原文',nearby:'原文近邻线索',candidate:'索引候选'}
const markets=['Human','Mouse','Rat','Rabbit','Pig','Dog','Chicken','Zebrafish','Bovine','Monkey','Sheep']
const grades=Object.keys(grading)
export const shelfStats={targets:new Set(base.map(r=>r.gene)).size,photos:base.flatMap(r=>r.images).length,profiles:base.length}
function Molecule(){
  return <svg className="ab-molecule" viewBox="0 0 314 180" fill="none" aria-hidden="true">
    <defs><linearGradient id="ab-glass" x1="0" x2=".85" y1=".1" y2="1"><stop stopColor="#85dfff"/><stop offset=".52" stopColor="#4e99fc"/><stop offset="1" stopColor="#235ada"/></linearGradient>
      <linearGradient id="ab-bright" x1=".2" y1="1" x2=".7" y2=".1"><stop stopColor="#4161d5"/><stop offset="1" stopColor="#a8edff"/></linearGradient></defs>
    <g stroke="#78b6f7" strokeWidth=".9" opacity=".72"><ellipse cx="163" cy="97" rx="127" ry="43" transform="rotate(-23 163 97)"/><ellipse cx="163" cy="97" rx="118" ry="63" transform="rotate(16 163 97)" strokeDasharray="2 4"/><path d="m5 63 38-18 32 23-2 37-38 17m221 16 25-17 28 13M240 13l31 15 3 32 33 16"/></g>
    <g fill="#87c1fd" stroke="white" strokeWidth="2">{[[43,45,4],[75,68,5],[35,122,4],[281,121,6],[271,28,4],[274,60,4],[69,150,6],[113,42,4],[250,104,5],[196,32,4]].map(([x,y,r])=><circle key={x+','+y} cx={x} cy={y} r={r}/>)}</g>
    <g transform="translate(157 91) rotate(16)" strokeLinecap="round">
      <g stroke="#2359bc" opacity=".13" strokeWidth="19" transform="translate(2 5)"><path d="M-10 59V6L-53-43M10 59V6L53-43M-72-34l26 29M72-34 46-5"/></g>
      <g stroke="url(#ab-glass)" strokeWidth="16"><path d="M-10 60V33M-10 15V4L-24-12M-36-26l-19-21M10 60V33M10 15V4L24-12M36-26l19-21"/></g>
      <path d="M-72-34l11 12M-49-9l11 12M72-34 61-22M49-9 38 3" stroke="url(#ab-bright)" strokeWidth="15"/>
      <path d="M-54-51l-5-5m-9 13-6-6M54-51l5-5m9 13 6-6" stroke="#4d9df6" strokeWidth="8"/>
      <path d="M-14 56V36M6 56V36M-13 12V6l-10-12M7 12V4l11-13M-40-26l-15-17M34-30l15-17M-71-31l8 9M71-35l-10 10" stroke="#e4faff" strokeOpacity=".68" strokeWidth="2.6"/>
      <path d="M-2 4h4M-2 13h4M-37-10l6-6M37-10l-6-6" stroke="#4975db" strokeWidth="3"/>
    </g>
  </svg>
}
const paperDOI=app=>app==='ICC'?'https://doi.org/10.1126/science.aal3321':'https://doi.org/10.1126/science.1260419'
const versionURL=(r,version)=>r.id&&r.source?r.source.replace('www.proteinatlas.org','v'+version+'.proteinatlas.org'):''
function AtlasCredit({r,img}){
  if(img.vendor)return <small className="ab-atlas-credit"><a {...external} href={r.store.page}>{r.brand} · 原厂图册 ↗</a><br/>图片版权归原提供方 · <a {...external} href={img.url}>查看原图 ↗</a></small>
  return <small className="ab-atlas-credit">
    <a href={r.source+'#'+img.app} {...external}>Human Protein Atlas ↗</a> · <a href="https://creativecommons.org/licenses/by/4.0/" {...external}>CC BY 4.0</a>
    <br/>图谱来源 · <a href={paperDOI(img.app)} {...external}>{img.app==='ICC'?'Thul 等，2017':'Uhlén 等，2015'} ↗</a> · <a href={img.url} {...external}>{img.url===img.thumb?'预览图':'原图'} ↗</a>
  </small>
}
function Photo({img,full=false,r,missing=false}){
  const [bad,setBad]=useState(false)
  const [smaller,preferThumb]=useState(false)
  if(!img||bad)return <span className="ab-noimg" role="img" aria-label="可在来源页查看"><svg viewBox="0 0 36 36" width="31" height="31" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m8 7 8 10v12M28 7l-8 10v12M5 12l5 6m21-6-5 6M16 23h4"/></svg><small>{bad?'图像暂不可用':missing?'该应用暂无图':r.seller?'原厂图册':r.store?.merchant?'渠道列名':'注册资料'}</small></span>
  return <img src={full&&!smaller?img.url:img.thumb} alt={r.sku+' '+(img.app?appLabels[img.app]+' 验证图':'原厂图')+(img.label?' · '+img.label:'')} loading={full?'eager':'lazy'} decoding="async" referrerPolicy="no-referrer" onError={()=>full&&!smaller&&img.url!==img.thumb?preferThumb(true):setBad(true)}/>
}
function Viewer({r,img,close}){
  const box=useRef()
  useEffect(()=>{const d=box.current;d.showModal?.();return ()=>d.close?.()},[])
  return <dialog ref={box} className="ab-dialog" onCancel={close} onClick={e=>{if(e.target===box.current)close()}}>
    <div className="rl-line"><strong>{r.sku} · {appLabels[img.app]||'原厂图册'} {img.label}</strong><button className="rl-btn" type="button" onClick={close}>关闭</button></div>
    <div className="ab-lightbox"><Photo img={img} r={r} full/></div>
    <small>{r.gene} / {r.sku} · {img.app||'应用待核'} · {img.vendor?'原厂产品图片':grading[img.grade]||'待核对'}</small>
    <AtlasCredit r={r} img={img}/>
  </dialog>
}
function Gallery({r,app,grade}){
  const [n,set]=useState(Math.max(0,r.images.findIndex(i=>imageFits(i,app,grade))))
  const [full,show]=useState(false)
  const current=r.images[n]||r.images[0]
  if(!current)return <div className="ab-vendor"><Photo r={r}/><div><h4>{r.brand} · {r.sku}</h4><small>{r.seller?'请在原厂产品页查看相应应用的图片和图注。':'未取得该货号的原厂验证图，可在来源页继续核对。'}</small><a {...external} href={r.seller||r.source}>{r.seller?'查看原厂产品资料':'查看来源记录'} ↗</a></div></div>
  const appName=appLabels[current.app]||'原厂图册'
  return <section className="ab-gallery">
    {app&&!r.images.some(i=>imageFits(i,app))&&<small className="ab-app-hint">所选 {appLabels[app]} 暂无对应图片。{current.app?'下方为同一货号的其他应用验证图。':'原厂未逐图标明应用。'}</small>}
    <div className="ab-picture">
      <button className={'ab-mainpic app-'+current.app} aria-label={'放大 '+r.sku+' '+appName+(current.app?' 验证图':'')} onClick={()=>show(true)}>
        <Photo key={current.thumb} img={current} r={r} full/>
        <b aria-hidden="true">⤢</b>
      </button>
      <div className="ab-about">
        <div className="rl-line"><strong>{appName}</strong><small>{n+1} / {r.images.length}</small></div>
        <small>{!current.vendor&&current.url===current.thumb?'预览图 · ':''}{current.label||({ICC:'免疫细胞化学',WB:'蛋白质印迹',IHC:'免疫组织化学'}[current.app])}</small>
        {current.vendor&&<span className="ab-grade aw-official">{current.app?'原厂验证图':'原厂图 · 应用待核'}</span>}
        {current.grade&&<span className={'ab-grade '+current.grade}>HPA · {grading[current.grade]||current.grade}</span>}
        <div className="ab-strip">{r.images.map((i,index)=><button key={i.thumb} aria-pressed={current.thumb===i.thumb} aria-label={'切换至 '+(appLabels[i.app]||'原厂图 '+(index+1))} onClick={()=>set(index)}>
          <Photo r={r} img={i}/><small>{i.app==='ICC'?'IF':i.app||'图 '+(index+1)}</small>
        </button>)}</div>
        <AtlasCredit r={r} img={current}/>
      </div>
    </div>
    {full&&<Viewer {...{r,img:current,close:()=>show(false)}}/>}
  </section>
}
function citationsLink(r){
  return 'https://europepmc.org/search?query='+encodeURIComponent(paperQuery(r.sku,r))
}
function Papers({r,app,verify,busy,back}){
  const [more,set]=useState(false)
  const ordered=[...r.papers].sort((a,b)=>Number(credited(b))-Number(credited(a))||Number(applicationMatches(b.app,app))-Number(applicationMatches(a.app,app))||Number(b.kind==='nearby')-Number(a.kind==='nearby')||Number(b.year)-Number(a.year))
  const count=evidence(r)
  return <section className="ab-papers">
    <div className="rl-line"><h4>引用与文献</h4>{verify&&<button type="button" className="rl-link" disabled={busy} onClick={verify}>{busy?'正在核对…':'按货号核对原文 ↗'}</button>}</div>
    <CitationNote r={r}/>
    {app&&<small className="ab-specific">{appLabels[app]} · {evidence(r,app)} 篇已关联文献明确标注此应用</small>}
    {r.count>r.papers.filter(p=>p.kind==='atlas').length&&<small>本页收录其中 {r.papers.filter(p=>p.kind==='atlas').length} 条，完整列表见 HPA 引用表。</small>}
    {ordered.slice(0,more?14:3).map(p=><a className="ab-paper" key={p.url} href={p.url} {...external}>
      <div><span className={credited(p)?'':'ab-muted'}>{category[p.kind]}</span>
        <small>{[p.app,p.journal,p.year].filter(Boolean).join(' · ')}</small>
      </div><strong>{p.title} ↗</strong>
      <small>{[p.pmid?'PMID '+p.pmid:'',p.pmcid,p.offset!=null?'段落偏移 '+p.offset:''].filter(Boolean).join(' · ')}</small>
    </a>)}
    {ordered.length>3&&<button onClick={()=>set(!more)} className="rl-link">{more?'收起文献':'展开其余 '+(ordered.length-3)+' 篇 ↓'}</button>}
    {ordered.some(p=>!credited(p))&&<small>近邻线索仅代表同段出现品牌与货号。候选论文来自索引匹配，应用和具体货号仍需核对。</small>}
    <div className="rl-ways"><a {...external} href={citationsLink(r)}>Europe PMC ↗</a>
      <a {...external} href={r.brand==='Proteintech'&&r.sku==='60004-1-Ig'?'https://www.citeab.com/antibodies/81353-60004-1-ig-gapdh-monoclonal-antibody':'https://www.citeab.com/antibodies/search'}>CiteAb {r.brand==='Proteintech'&&r.sku==='60004-1-Ig'?'产品页':'检索'} ↗</a>
      {r.count!=null&&<a {...external} href={r.source+'#relevant_publications'}>HPA 引用表 ↗</a>}<button type="button" className="rl-link" onClick={back}>↑ 返回详情</button></div>
  </section>
}
function Profile({r,app,grade,buy,location,patch,download,snapshot,toggle,chosen,locked,verify,renew,busy,feedback}){
  const papers=useRef(),head=useRef(),quotes=useRef()
  const jump=ref=>ref.current?.scrollIntoView({block:'start'})
  return <article ref={head} className="ab-profile" aria-label="抗体详情">
    <div className="ab-inner">
      <div className="ab-phead">
        <div><small>{r.brand} · <strong>{r.sku}</strong></small><h3>{r.name}{r.clone?' ['+r.clone+']':''}</h3></div>
        <button className="rl-btn" aria-pressed={chosen} disabled={!chosen&&locked} onClick={toggle}>{chosen?'已加入对比':'＋ 对比'}</button>
      </div>
      <div className="ab-paths">
        {r.rrid&&<a href={'https://www.antibodyregistry.org/'+r.rrid} {...external}>RRID {r.rrid} ↗</a>}
        {r.rridVersion===24&&<a href={versionURL(r,24)} {...external}>编号来源 · HPA v24 ↗</a>}
        {r.id&&<a href={r.source} {...external}>{r.id} · HPA 档案 ↗</a>}
        {r.providerRef&&<a href={r.providerRef} {...external}>{sourceLabel(r)} ↗</a>}
        {r.seller&&<a href={r.seller} {...external}>{sellerLabel(r)} ↗</a>}
        <button className="rl-link" type="button" onClick={()=>jump(papers)}>引用与文献{evidence(r)?' · '+evidence(r):''} ↓</button>
        <button className="rl-link" type="button" onClick={()=>r.store?jump(quotes):buy(r)}>国内报价 →</button>
      </div>
      <Gallery key={profileKey(r)+app+grade+(r.store?.checked||'')} r={r} app={app} grade={grade}/>
      <div ref={quotes}><QuoteBox {...{r,buy,renew,snapshot}} working={busy}/>
        <AntibodyDirectory record={r} {...{location,patch,download}}/>
      </div>
      <div className="ab-kv">
        <div><small>宿主 / 亚型</small>{[hostOf(r),r.isotype].filter(Boolean).join(' · ')}</div>
        <div><small>类型 / 克隆号</small>{[clonality[r.clonality],r.clone].filter(Boolean).join(' · ')||'待核对'}</div>
        <div><small>反应物种</small>{speciesOf(r)}</div>
        <div><small>应用记录</small>{appsOf(r)}{r.id&&applicationList(r).some(k=>!r.apps.includes(k))&&<small>仅有文献 · {applicationList(r).filter(k=>!r.apps.includes(k)).map(k=>appLabels[k]).join(' / ')}</small>}</div>
      </div>
      <small className={r.note.includes('另写')?'rw-alert':''}>{r.note} · {dateLabel(r.date)}</small>
      <button className="rl-btn rl-fill ab-buy" onClick={()=>buy(r)}>{r.store?'按品牌和货号扩展国内采购渠道':'查这支抗体的国内报价'} <span>→</span></button>
      {feedback&&<small role="status">{feedback}</small>}
      <div ref={papers}><Papers key={profileKey(r)+app} r={r} app={app} verify={verify} busy={busy} back={()=>jump(head)}/></div>
    </div>
  </article>
}
function Filters({v,change,opts,label}){
  return <select value={v||''} aria-label={label} onChange={e=>change(e.target.value)}><option value="">{label}</option>
    {opts.map(([k,name])=><option key={k} value={k}>{name}</option>)}
  </select>
}
function Comparison({cards,remove,buy,close}){
  return <div className="ab-compare">
    <div className="rl-line"><h3>抗体选型对比</h3><button className="rl-link" onClick={close}>返回列表</button></div>
    <div className="ab-scroll"><table><thead><tr><th>证据维度</th>{cards.map(r=><th key={profileKey(r)}>{r.brand}<br/>{r.sku}<br/><button onClick={()=>remove(r)} className="rl-link">移除</button></th>)}</tr></thead>
      <tbody>{[
        ['目标',r=>r.gene],['验证图',r=>r.images[0]?<a {...external} href={r.source}><Photo img={r.images[0]} r={r}/></a>:<a {...external} href={r.seller||r.source}>{r.seller?'查看原厂':'注册记录'} ↗</a>],
        ['RRID',r=>r.rrid],['克隆号',r=>r.clone],['宿主 / 类型',r=>blurb(r)],['应用',appsOf],['反应物种',speciesOf],
        ['原厂图',r=>officialCount(r)?officialCount(r)+' 张':'未收录'],['国内公开标价',r=>priceMark(r)||'待询价'],['原厂标注引用量',r=>r.store?.reported!=null?r.store.reported+' 篇':'待核对'],
        ['HPA 评级',r=>r.images.filter(i=>!i.vendor).map(i=>i.app+' '+(grading[i.grade]||'待核对')).join(' · ')],
        ['产品与资料',r=><>{r.seller&&<a href={r.seller} {...external}>{sellerLabel(r)} ↗</a>}{r.seller&&r.providerRef&&<br/>}{r.providerRef&&<a href={r.providerRef} {...external}>{sourceLabel(r)} ↗</a>}{!r.seller&&!r.providerRef&&<a href={r.source} {...external}>来源档案 ↗</a>}</>],
        ['关联文献',r=><a {...external} href={r.count!=null?r.source+'#relevant_publications':r.seller||citationsLink(r)}>{evidence(r)?evidence(r)+' 篇有据可查':'继续检索'} ↗</a>],
        ['国内采购',r=><button className="rl-btn" onClick={()=>buy(r)}>查询报价</button>]
      ].map(([k,render])=><tr key={k}><th>{k}</th>{cards.map(r=><td key={profileKey(r)}>{render(r)||'未列出'}</td>)}</tr>)}</tbody></table></div>
    <small>只比较所列证据，不同来源收录范围各异。宿主和适用物种是两个独立条件。</small>
  </div>
}
function exportAb(cards,download,snapshot=false){
  const head=['靶点','品牌','货号','RRID','克隆号','宿主','亚型','类型','应用','反应物种','厂商页','资料来源','记录类型','图片提供方','验证应用','图像链接','图片评级','图注','HPA 引用数','文献证据','文献应用','题名','期刊','年份','PMID','PMCID','原文链接','档案核对时间','索引检索时间','图谱来源论文','RRID 来源','注册记录','提供方资料','产品链接类别','厂商标注引用量','国内价格状态','渠道','规格','公开人民币价','库存','交期','联系方式','购买链接','价格时间','上次同规格价格','上次时间']
  const rows=cards.flatMap(r=>{
    const items=[...r.images.map(img=>({img})),...r.papers.map(p=>({p})),...(r.store?.offers||[]).map(o=>({o})),...(r.store?.earlier||[]).map(o=>({o,earlier:true}))]
    if(!items.length)items.push({})
    return items.map(({img,p,o,earlier})=>[r.gene,r.brand,r.sku,r.rrid,r.clone,hostOf(r),r.isotype,clonality[r.clonality],appsOf(r),speciesOf(r),r.seller,r.source,
      img?img.app?'验证图':'原厂图（应用待核）':p?'文献':o?'报价':'资料',img?.vendor?r.brand+' · 原厂':img?'Human Protein Atlas · CC BY 4.0':'',img?.app,img?.url,grading[img?.grade],img?.label,r.count,category[p?.kind],p?.app,p?.title,p?.journal,p?.year,p?.pmid,p?.pmcid,p?.url,r.date,p&&r.index?.date,
      img&&!img.vendor?paperDOI(img.app):'',registrationLink(r),r.rrid?'https://www.antibodyregistry.org/'+r.rrid:'',r.providerRef,r.seller?sellerLabel(r):'',r.store?.reported,o?(earlier||r.store.status==='historical'?'历史参考':o.locked?'登录可见':o.price?snapshot?'实测快照':'已核对':'待询价'):'',o?.company,o?.size,o?.price,o?.stock,o?.lead,o?.contact,o?.url,o?.date,o?.lastPrice,o?.lastDate])
  })
  download('试剂仓库-抗体与文献',[head,...rows])
}
export function AntibodyPanel({session,s,patch,rpc,buy,download,extended,setExtended,onDone,location}){
  const q=s.abQuery?.trim()||''
  const f=s.abFilters||{}
  const [v,set]=useState(()=>session.antibody?.q===q?session.antibody:{})
  const [updates,record]=useState(()=>session.updatedAb||{})
  const [selected,pickRow]=useState(s.abSelected||'')
  const [limit,show]=useState(12)
  const [compare,comparing]=useState(false)
  const [busy,spin]=useState('')
  const [feedback,note]=useState('')
  const ctrl=useRef(),rhs=useRef(),top=useRef(),offers=useRef(),left=useRef()
  const job=useResearch({rpc,session,query:q,extended,onDone,slot:'abMarket'})
  const filter=x=>{patch({abFilters:{...f,...x}});show(12);comparing(false);if(left.current)left.current.scrollTop=0}
  const chosen=s.abCompare||[]
  const ids=chosen.map(profileKey)
  const toggle=r=>{
    const key=profileKey(r)
    const next=ids.includes(key)?chosen.filter(c=>profileKey(c)!==key):chosen.length<4?[...chosen,r]:chosen
    patch({abCompare:next})
    if(next.length<2)comparing(false)
  }
  const change=abQuery=>{
    enqueue(abQuery.trim())
    patch({abQuery,abSelected:'',abFilters:{},abHistory:false})
    pickRow('');show(12);comparing(false);note('')
    if(left.current)left.current.scrollTop=0
  }
  useEffect(()=>{
    spin('');note('')
    return ()=>{ctrl.current?.abort();ctrl.current=null}
  },[q])
  const examples=!rpc&&session.examples
  const local=abSearch(examples?[...examples.cards,...base]:base,q)
  const active=v.q===q?v.value:null
  const found=active?.cards||[]
  const combined=active?.source==='vendors'||active?.source==='ambiguous'||active?.source==='history'&&found.length?found:mergeProfiles([...local,...found])
  const candidates=mergeProfiles([...combined,...combined.map(c=>updates[profileKey(c)]).filter(Boolean)])
  const hasFilter=Object.values(f).some(Boolean)
  const priority=r=>q?score(r):r.id==='HPA061280'?150:r.id==='HPA040067'?112:r.sku==='60004-1-Ig'?110:r.id==='HPA001762'?108:r.sku==='2118'?102:r.id==='HPA000451'?101:score(r)
  const results=candidates.filter(r=>(!f.app||applicationList(r).includes(f.app))&&(!f.host||r.host===f.host)&&(!f.species||r.species.includes(f.species))&&(!f.brand||r.brand===f.brand)&&
    (!f.type||r.clonality===f.type)&&(!f.image&&!f.grade||r.images.some(i=>i.app&&imageFits(i,f.app,f.grade)))&&(!f.paper||evidence(r,f.app))&&(!f.factory||r.images.some(i=>i.vendor&&imageFits(i,f.app,f.grade)))&&(!f.price||lowest(r))&&(!f.sold||r.store&&!r.store.merchant))
    .sort((a,b)=>f.order==='official'?(b.store?.reported??-1)-(a.store?.reported??-1)||score(b)-score(a):f.order==='refs'?evidence(b,f.app)-evidence(a,f.app)||score(b)-score(a):f.order==='images'?b.images.length-a.images.length||score(b)-score(a):priority(b)-priority(a))
  const current=results.find(r=>profileKey(r)===selected)||results[0]
  const key=current?profileKey(current):''
  const brands=[...new Set(candidates.map(r=>r.brand))].sort()
  const b=!!q&&privateOrRisk(q)
  const click=r=>{
    pickRow(profileKey(r));patch({abSelected:profileKey(r)});note('')
    requestAnimationFrame(()=>{if(top.current?.offsetWidth<805)rhs.current?.scrollIntoView({block:'start'});else if(rhs.current)rhs.current.scrollTop=0})
  }
  const value=v.q===q?v.value:null
  const auto=!!rpc&&s.abAuto!==false
  const timer=useRef(),intended=useRef(''),ime=useRef(false)
  const clearAuto=()=>{clearTimeout(timer.current);intended.current=''}
  const searchReady=term=>{
    try{return term.length>=2&&term.length<=64&&/^[\p{L}0-9.()_ +:/-]+$/u.test(publicTerm(term))&&!/(?:方案|研究|实验|课题|样品|样本|患者|项目|病人|病例|地址|联系人|电话|订购|订单|我的|查询|帮我|需要|分析|怎么|谢谢|搜索|怎么做)/.test(term)}catch{return false}
  }
  const applyResult=(item,showNow=true)=>{
    if(showNow){session.antibody=item;show(12)}
    set(item)
  }
  const lookup=async(paper=false,refresh=false,history=false,automatic=false,one=false,expand=false)=>{
    clearAuto()
    if(ctrl.current||!rpc||!paper&&!q)return
    const ac=ctrl.current=new AbortController()
    spin(paper?'paper':one?'one':'find');note('');comparing(false)
    let progressTimer,done=false,revision=0
    try{
      if(!paper&&!one&&!history){
        job.clear()
        if(!value?.cards?.length&&!globalThis.crypto?.randomUUID){
          const old=await rpc({op:'antibodyHistory',query:q},ac.signal).catch(()=>null)
          if(ac.signal.aborted)return
          if(old?.cards?.length)applyResult({q,value:old},false)
        }
      }
      const request=paper?{op:'antibodyPapers',query:current.sku,key}:one?{op:'antibodies',query:current.brand+' '+current.sku,refresh:true}:{op:history?'antibodyHistory':'antibodies',query:q,refresh}
      if(expand)request.expand=true
      if(!paper&&!history&&!one&&globalThis.crypto?.randomUUID){
        request.run=globalThis.crypto.randomUUID()
        const poll=async()=>{
          if(done||ac.signal.aborted)return
          const d=await rpc({op:'antibodyProgress',query:q,run:request.run,after:revision},ac.signal).catch(()=>null)
          if(done||ac.signal.aborted)return
          if(d?.update&&d.cards?.length){
            revision=d.revision
            set(item=>{
              const list=item.q===q?item.value?.cards||[]:[]
              return {q,value:{...d,cards:mergeProfiles([...list,...d.cards])}}
            })
          }
          progressTimer=setTimeout(poll,1250)
        }
        progressTimer=setTimeout(poll,1450)
      }
      const data=await rpc(request,ac.signal)
      if(ac.signal.aborted)return
      if(paper||one){
        const row=paper?data.card:data.cards.find(c=>profileKey(c)===key)
        if(!row){note('本次未确认相同的品牌与货号，已保留原记录。');return}
        const next=session.updatedAb={...session.updatedAb,[key]:row}
        record(next)
        patch({abCompare:(session.current.abCompare||[]).map(c=>profileKey(c)===key?row:c)})
        note((paper?(data.error||'已读取 '+(data.sampled||0)+' 条题录，抽查 '+(data.checked||0)+' 篇开放全文。'):row.store?.status==='historical'?'仅保留历史报价。':'已复核 '+row.sku+' 的公开资料。')+(data.receipt?.state==='saved'?'已存入服务器。':data.receipt?.state==='pending'?'等待补传。':''))
      }else{
        if(data.expanded&&value){
          data.cards=data.cards.map(r=>r.store?.status==='historical'?value.cards.find(v=>profileKey(v)===profileKey(r)&&v.store?.status==='current')||r:r)
          data.summary.priced=data.cards.filter(lowest).length
          note(data.newCount?'已补充 '+data.newCount+' 支抗体。':'本轮没有查到更多可核实的产品。')
          show(data.cards.length)
        }
        applyResult({q,value:data},!data.expanded)
        if(data.expanded)session.antibody={q,value:data}
        const next={...session.updatedAb}
        for(const c of data.cards)delete next[profileKey(c)]
        record(next);session.updatedAb=next
        patch({abCompare:(session.current.abCompare||[]).map(c=>data.cards.find(i=>profileKey(i)===profileKey(c))||c)})
        if(!history&&data.source!=='vendors'&&!data.choices&&!automatic){
          const target=abProduct(q,data.cards)
          if(target)job.execute({target,rediscover:refresh})
          else note('暂未确认此 RRID 的货号，未向采购渠道发送查询。')
        }
        if(data.error)note(data.error)
      }
      if(!history)onDone?.()
    }catch(e){if(!ac.signal.aborted)note(e.message||'未完成调研，仍可查看已收录记录。')}
    finally{done=true;clearTimeout(progressTimer);if(ctrl.current===ac){ctrl.current=null;spin('')}}
  }
  const enqueue=term=>{
    clearAuto()
    intended.current=term

  }
  useEffect(()=>{
    if(!auto||s.abHistory||ime.current||intended.current!==q||!searchReady(q))return
    const term=q
    timer.current=setTimeout(()=>{
      if(ime.current||intended.current!==term||ctrl.current||job.busy)return
      lookup(false,false,false,true)
    },1250)
    return ()=>clearTimeout(timer.current)
  },[q,auto])
  useEffect(()=>{
    if(!s.abHistory||!rpc||!q)return
    patch({abHistory:false})
    ctrl.current?.abort();ctrl.current=null
    job.clear()
    lookup(false,false,true)
  },[q,s.abHistory])
  const stop=()=>{clearAuto();ctrl.current?.abort();ctrl.current=null;job.cancel();spin('');note('已停止本轮检索。')}
  const marketVisible=job.error||job.result||job.busy||job.old
  const activeCompare=compare&&chosen.length>=2
  return <div ref={top} className="ab-panel">
    <section className="ab-hero">
      <Molecule/>
      <div className="ab-headline"><h2>抗体检索</h2><p>按靶点检索多家厂商，核对原厂图片、引用文献和国内报价。</p></div>
      <form className="ab-search" onSubmit={e=>{e.preventDefault();if(!b&&q&&!ime.current)lookup()}}>
        <SearchIcon size={22}/><input aria-label="搜索抗体" maxLength={125} value={s.abQuery||''} onCompositionStart={()=>{ime.current=true;clearAuto()}} onCompositionEnd={e=>{ime.current=false;const text=e.currentTarget.value.trim();if(auto&&searchReady(text)){enqueue(text);timer.current=setTimeout(()=>{if(intended.current===text&&text===q)lookup(false,false,false,true)},1250)}}} onChange={e=>change(e.target.value)} placeholder="输入靶点、抗体货号、克隆号或 RRID"/>
        {q&&<button aria-label="清空抗体搜索" type="button" onClick={()=>change('')} className="rl-link">清空</button>}
        {busy||job.busy?<button className="rl-btn" type="button" onClick={stop}>停止</button>:rpc?
          <button type="submit" className="rl-btn rl-fill" disabled={!q||b}>联网调研</button>:<button type="button" className="rl-btn rl-fill" onClick={()=>left.current?.scrollIntoView()}>查看结果</button>}
      </form>
      <div className="ab-picks"><small>{examples?'实测靶点':'常用靶点'}</small>{(examples?.targets||pick).map(x=><button type="button" aria-pressed={q===x} onClick={()=>change(x)} key={x}>{x}</button>)}</div>
    </section>
    <div className="ab-under">{rpc?<label className="rw-network"><input type="checkbox" checked={auto} onChange={e=>{clearAuto();patch({abAuto:e.target.checked})}}/><span>输入后自动联网</span><small>仅输入公开靶点或编号</small></label>:<small>{examples?examples.date+' 联网实测快照 · 报价仅供参考，图片从原厂或 HPA 加载，实时更新请打开 DSH。':'独立预览 · 图像从 HPA 加载，联网调研和自动入库需使用 DSH 插件。'}</small>}
      {rpc?<small>靶点检索无需模型 · 自动归档 · 回车立即查询</small>:<small>{examples?examples.targets.length+' 个实测靶点 · '+examples.cards.length+' 条联网记录':shelfStats.targets+' 个常用靶点 · '+shelfStats.photos+' 张验证图'}</small>}
    </div>
    {b&&<p role="alert">仅支持常规科研抗体查询。</p>}
    {(busy==='find'||busy==='one'||value||feedback||marketVisible)&&<div className="ab-status">
      <SearchNote value={value} busy={busy==='find'||busy==='one'} old={!!value?.cards?.length}/>
      {busy==='one'&&<small>正在单独复核选中的货号…</small>}
      {feedback&&<small role="status">{feedback}</small>}
      {marketVisible&&<button type="button" className="rl-link" onClick={()=>offers.current?.scrollIntoView({block:'start'})}>{job.busy?'国内报价核对中…':job.result?'查看国内采购 · '+job.result.rows.filter(r=>r.price).length+' 条标价 ↓':'查看采购检索 ↓'}</button>}
      {value?.loadMore&&rpc&&!busy&&<button type="button" className="rl-btn" onClick={()=>lookup(false,false,false,false,false,true)}>继续查更多货号</button>}
      {value&&rpc&&!busy&&!job.busy&&<button type="button" className="rl-link" onClick={()=>lookup(false,true)}>刷新资料</button>}
    </div>}
    <section className="ab-controls">
      <div className="ab-filters">
        <Filters label="全部应用" opts={Object.entries(appLabels).filter(([k])=>k!=='IF')} v={f.app} change={app=>filter({app})}/>
        <Filters label="反应物种" opts={markets.map(x=>[x,speciesLabels[x]])} v={f.species} change={species=>filter({species})}/>
        <Filters label="全部宿主" opts={[...new Set(candidates.map(r=>r.host).filter(Boolean))].sort().map(x=>[x,speciesLabels[x]||x])} v={f.host} change={host=>filter({host})}/>
        <Filters label="抗体类型" opts={Object.entries(clonality).filter(([k])=>candidates.some(c=>c.clonality===k))} v={f.type} change={type=>filter({type})}/>
        <Filters label="全部品牌" opts={brands.map(x=>[x,x])} v={f.brand} change={brand=>filter({brand})}/>
        <Filters label="HPA 评级" opts={grades.map(x=>[x,grading[x]])} v={f.grade} change={grade=>filter({grade})}/>
        <label><input type="checkbox" checked={!!f.image} onChange={e=>filter({image:e.target.checked})}/>有验证图</label>
        <label><input type="checkbox" checked={!!f.paper} onChange={e=>filter({paper:e.target.checked})}/>{f.app?'有本应用引用':'有引用'}</label>
        <label><input type="checkbox" checked={!!f.factory} onChange={e=>filter({factory:e.target.checked})}/>原厂图</label>
        <label><input type="checkbox" checked={!!f.price} onChange={e=>filter({price:e.target.checked})}/>人民币报价</label>
        {hasFilter&&<button type="button" className="rl-link" onClick={()=>patch({abFilters:{}})}>重置</button>}
      </div>
    </section>
    <div className="ab-toolbar">
      <div><strong>{results.length} 支抗体</strong><small> · {new Set(results.map(r=>r.brand)).size} 个来源</small>
        <Filters label="精选优先" opts={[[ 'refs','按关联引用数'],['images','按验证图数'],['official','按原厂标注引用量']]} v={f.order} change={order=>filter({order})}/>
      </div>
      <div><button type="button" className="rl-link" disabled={!results.length} onClick={()=>exportAb(results,download,!!examples)}>导出资料</button>
        <button type="button" className={'rl-btn '+(chosen.length>=2?'rl-fill':'')} disabled={chosen.length<2} onClick={()=>comparing(!compare)}>{activeCompare?'返回':'对比'} {chosen.length}/4</button></div>
    </div>
    {activeCompare?<Comparison cards={chosen.map(r=>candidates.find(c=>profileKey(c)===profileKey(r))||updates[profileKey(r)]||r)} remove={toggle} buy={buy} close={()=>comparing(false)}/>:current?<div className="ab-layout">
      <div className="ab-collection" ref={left} aria-label="抗体检索结果">
        {results.slice(0,limit).map(r=>{
          const id=profileKey(r),img=r.images.find(x=>imageFits(x,f.app,f.grade))
          const chosen=ids.includes(id)
          const count=evidence(r,f.app)
          return <div key={id} className={'ab-item'+(id===key?' ab-picked':'')}>
            <button type="button" className="ab-row" aria-pressed={id===key} onClick={()=>click(r)}>
              <span className="ab-thumb"><Photo key={img?.thumb||id} img={img} r={r} missing={!!f.app&&!!r.images.length&&!img}/></span>
              <span className="ab-itemtext"><strong>{displayTarget(r.gene)||r.rrid}{r.clone?' · '+r.clone:''}</strong><small>{r.brand} · {r.sku}</small>
                <small>{[hostOf(r),clonality[r.clonality],applicationList(r).map(x=>x==='ICC'?'IF':x).slice(0,4).join(' / ')].filter(Boolean).join(' · ')}</small>
                <span className="ab-tagline">{officialCount(r)>0?<span>{officialCount(r)} 张原厂图</span>:r.images.length>0&&<span>{r.images.length} 张{f.app?'图合计':'验证图'}</span>}{count>0&&<span>{count} 篇{f.app?appLabels[f.app]+' ':''}引用</span>}{!count&&r.papers.length>0&&<span>{evidence(r)?'另有文献':'文献待核'}</span>}{!r.images.length&&!r.papers.length&&<span>{storeCaption(r)}</span>}{priceMark(r)&&<span className="aw-chip">{priceMark(r)}</span>}</span>
              </span>
            </button>
            <button className="ab-add" type="button" disabled={!chosen&&ids.length>=4} aria-label={(chosen?'移除':'对比')+' '+r.sku} aria-pressed={chosen} title={chosen?'从抗体对比中移除':'加入抗体对比'} onClick={()=>toggle(r)}>{chosen?'✓':'＋'}</button>
          </div>
        })}
        {results.length>limit&&<button type="button" className="rl-btn ab-more" onClick={()=>show(limit+16)}>加载更多 · 还剩 {results.length-limit} 支</button>}
      </div>
      <div className="ab-right" ref={rhs}>
        <button type="button" className="rl-link ab-back" onClick={()=>left.current?.scrollIntoView({block:'start'})}>↑ 返回抗体列表</button>
        <Profile key={key} snapshot={examples?.date} {...{location,patch,download}} r={current} app={f.app} grade={f.grade} chosen={ids.includes(key)} locked={ids.length>=4} toggle={()=>toggle(current)} buy={buy} verify={rpc?()=>lookup(true):null} renew={rpc?()=>lookup(false,true,false,false,true):null} busy={!!busy} feedback={busy==='paper'?feedback:''}/>
      </div>
    </div>:!b&&value?.choices?<div className="ab-empty" role="status">
      <strong>「{q}」在 HGNC 中对应 {value.choiceCount} 个人类靶点</strong>
      <p>请选定正式基因符号，避免把不同抗体的验证图、引用和价格混在一起。{value.choiceCount>value.choices.length?'下方仅显示部分候选。':''}</p>
      <div className="ab-picks aw-choices">{value.choices.map(g=><button key={g} type="button" onClick={()=>change(g)}>{g}</button>)}</div>
      <p>{auto?'选定后自动查询。':'选定后点击「联网调研」。'}也可直接输入 UniProt 编号或厂商货号。</p>
    </div>:!b&&<div className="ab-empty"><strong>{hasFilter?'没有符合当前筛选条件的抗体':busy?'正在查找更多抗体…':value?'未找到可确认的抗体档案':'本地暂无匹配，可直接联网查询'}</strong>
      <p>{hasFilter?'可尝试重置筛选条件。':'也可以尝试标准基因符号、英文靶点或完整货号。'}</p>
      {hasFilter&&<button className="rl-btn" onClick={()=>patch({abFilters:{}})}>重置筛选</button>}
      {q&&<button className="rl-btn" onClick={()=>buy({sku:q,brand:''})}>转到通用试剂查询 →</button>}
    </div>}
    {rpc&&<details className="aw-settings"><summary>扩展采购设置</summary><NetworkOption checked={extended} change={setExtended}/><small>只适用于手动扩展采购或未识别的货号。自动靶点调查不会执行付费搜索。</small></details>}
    <div ref={offers}><ResearchResults {...{job,location,download}} select={query=>buy({brand:'',sku:query})}/></div>
    <small className="ab-credit">RRID、注册厂商及货号可查 <a href="https://www.antibodyregistry.org/faq" {...external}>Antibody Registry · CC0</a>。原厂图片按货号引用，版权归提供方。图谱图片和图谱引用来自 <a href="https://www.proteinatlas.org/about/licence" {...external}>Human Protein Atlas · CC BY 4.0</a>。图谱原始论文见 <a href={paperDOI('IHC')} {...external}>Uhlén 等，2015</a> 与 <a href={paperDOI('ICC')} {...external}>Thul 等，2017</a>。按货号核对原始档案。引用栏仅统计已关联记录，不同来源的数量不可直接作为性能排名。</small>
  </div>
}
