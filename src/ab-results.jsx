import React from 'react'
import {Receipt,external,timeLabel} from './warehouse-panel.jsx'
import {amount,isUnavailable} from './sourcing.js'
import {splitGroups} from './warehouse-data.js'
import {priceRows} from './ab-evidence.js'
import {citedCount} from './antibodies.js'

export const lowest=c=>priceRows(c).filter(r=>r.price&&!isUnavailable(r.stock)).sort((a,b)=>a.price-b.price)[0]
export const priceMark=c=>{
  const first=lowest(c)
  return first?amount(first.price)+' / '+first.size:c.store?.status==='historical'?'历史报价':priceRows(c).some(r=>r.locked)?'登录可见':c.store?.merchant?'需询价':''
}
export const storeCaption=c=>c.store?.merchant?'国内渠道列名':c.store?'原厂产品页':c.id?'图谱验证':'登记或文献资料'
export function SearchNote({value,busy,old}){
  if(busy)return <div className="aw-notice" role="status"><i className="aw-pulse"/><strong>{value?.source==='partial'?'已收到 '+value.cards.length+' 条结果，继续核对其余来源':old?'已显示存档，正在更新价格和证据':'正在核对原厂目录、图册、文献与国内报价'}</strong><small>可继续查看已有资料</small></div>
  if(!value)return null
  if(value.source==='ambiguous')return <small className="aw-line">名称有歧义，请选择一个靶点。尚未向厂商发送查询。</small>
  if(value.source==='partial')return <small>仅显示已返回的结果，本轮归档尚未确认。</small>
  if(value.source!=='vendors')return <small className="aw-line"><Receipt r={value.receipt}/> · {value.source==='history'?(value.reused?'历史档案 · '+value.reused+' 条'+(value.stamp?' · '+timeLabel(value.stamp):''):'暂无已存档案，显示本地匹配'):value.source==='cached'?'复用服务器资料':value.failed?'部分来源未响应':value.source==='registry'?'已匹配品牌资料':value.source==='resolver'?'已查 Antibody Registry':'已查 Human Protein Atlas'}{value.related?' · 关联结果，请复核靶点':''}</small>
  const {summary:s}=value
  const errors=value.sources.filter(x=>x.failed)
  return <div className="aw-summary">
    <div className="aw-summary-top"><strong>{value.target}</strong>
      {value.accession&&<a {...external} href={'https://www.uniprot.org/uniprotkb/'+value.accession+'/entry'}>{value.accession} ↗</a>}
      <span>{s.brands} 个品牌</span><span>{s.figures} 张原厂图</span>
      <span>{s.links} 条产品文献关联</span><span>{s.priced} 支有公开价</span>
      <Receipt r={value.receipt}/>
    </div>
    <details><summary>来源与覆盖范围 · {(value.ms/1000).toFixed(1)} 秒{value.reused?' · 复用 '+value.reused+' 条档案':''}{errors.length?' · '+errors.length+' 个来源有缺项':''}</summary>
      {Number.isSafeInteger(value.hgnc)&&<small className="aw-gene-ref">人类靶点 · <a {...external} href={'https://www.genenames.org/data/gene-symbol-report/#!/hgnc_id/HGNC:'+value.hgnc}>HGNC:{value.hgnc} ↗</a> · 命名表 {value.geneRelease} · 已核对正式符号及唯一别名</small>}
      <div className="aw-sources">{value.sources.map(x=><small className={x.failed?'aw-incomplete':''} key={x.id}>{x.label} · {x.found}{x.available>x.found?' / '+x.available:''}{x.cached?' · 复用目录':''}{x.failed?' · 部分未核实':''}</small>)}</div>
      <small>各来源的数目指本轮匹配的产品、渠道或文献核对任务。仅列首批可核实结果，来源间可能重复。{value.loadMore?'点击「继续查更多货号」可补充下一批。':value.more?'可输入完整货号继续核对。':''}厂商总引用量、已列题录和检索命中分别统计。</small>
    </details>
  </div>
}
export function QuoteBox({r,buy,renew,working,snapshot}){
  const store=r.store
  if(!store)return null
  const stale=store.status==='historical'
  const groups=splitGroups(store.offers)
  const needPrice=store.status==='unavailable'
  return <section className="aw-offers" aria-label="该货号国内报价">
    <div className="rl-line"><h4>{snapshot?'国内采购 · '+snapshot+' 快照':stale?'国内历史报价':'国内采购'}</h4>
      {!!renew&&<button type="button" className="rl-link" disabled={working} onClick={renew}>刷新这支抗体</button>}
    </div>
    {stale&&<small className="aw-warning">保存于上次查询，仅供参考。刷新成功后才参与本轮比价。</small>}
    {!groups.length?<div className="aw-noquote"><span>{needPrice?'本次未能读取报价':'未查到可核对的人民币报价'}</span><button className="rl-link" type="button" onClick={()=>buy(r)}>查国内渠道 →</button></div>:
    groups.map(g=>{
      const rank=g.comparison
      const compare=!stale&&rank.count>1
      return <div className="aw-pack" key={g.size}>
        <div><strong>{g.size}</strong>{compare?<span className="aw-spread">{rank.count} 家可比 · 价差 {amount(rank.spread)}</span>:<small>{stale?'上次记录':g.rows.length>1?'同规格来源':'商品规格'}</small>}</div>
        {g.rows.map((v,i)=>{
          const price=v.price
          const best=compare&&price===rank.best&&!isUnavailable(v.stock)
          const showDelta=!stale&&v.lastPrice&&price&&v.lastPrice!==price
          return <div key={v.url+i} className="aw-price">
            <div><b>{price?amount(price):v.locked?'登录可见':'需询价'}</b>{best&&<em>同规格最低</em>}
              {showDelta&&<small title={'上次 '+timeLabel(v.lastDate)+' '+amount(v.lastPrice)}>{price>v.lastPrice?'较上次 +':'较上次 −'}{amount(Math.abs(price-v.lastPrice))}</small>}
            </div>
            <div><a {...external} href={v.url}>{v.company} ↗</a>
              <small>{[v.type,v.basis,v.stock?'库存 '+v.stock:'库存待核',v.lead?'货期 '+v.lead:'交期待核'].filter(Boolean).join(' · ')}</small>
              <small>{v.via?v.via+' ':''}{v.contact||''}{v.contact?' · ':''}{timeLabel(v.date)}{v.contactUrl&&<> · <a {...external} href={v.contactUrl}>联系渠道 ↗</a></>}</small>
            </div>
          </div>
        })}
      </div>
    })}
    {!!store.earlier?.length&&<div className="aw-previous">
      <strong>其他历史标价 · 不参与本轮比价</strong>
      {store.earlier.map(o=><small key={o.url+o.size}><span>{o.size} · {amount(o.price)}</span> <a {...external} href={o.url}>{o.company} ↗</a> · {timeLabel(o.date)}</small>)}
    </div>}
    {groups.length>0&&<small>按同品牌、货号和包装比较有效公开价。税费、运费和交付以商家确认为准。</small>}
  </section>
}
export function CitationNote({r}){
  const reported=r.store?.reported
  const linked=r.papers.filter(p=>p.kind==='vendor').length
  const parts=[reported!=null?'原厂标注 '+reported.toLocaleString('zh-CN')+' 篇':'',linked?'原厂列出的题录 '+linked+' 篇':'',r.count!=null?'HPA 列出 '+r.count+' 篇引用':'',r.papers.some(p=>p.kind==='reviewed')?'已核对原文 '+r.papers.filter(p=>p.kind==='reviewed').length+' 篇':''].filter(Boolean)
  return <small>{parts.join(' · ')||(citedCount(r)?'已关联 '+citedCount(r)+' 篇':'暂无已核实的引用')}
    {r.index&&<> · {r.index.source} 命中 {r.index.hits.toLocaleString('zh-CN')} 条，非引用总数 · {timeLabel(r.index.date)}</>}
    {reported>linked&&r.seller&&<> · <a {...external} href={r.seller}>原厂完整列表 ↗</a></>}
  </small>
}
