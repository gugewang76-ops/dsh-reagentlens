import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {unpackChina,channelStats,companyExport,channelExport} from '../src/china.js'
import {csv} from '../src/core.js'
import {buyBook,buyExport} from '../src/sourcing.js'
const {rows,checked}=unpackChina(JSON.parse(readFileSync('src/china.json')))
const sorted=[...rows].sort((a,b)=>Number(Boolean(b.general))-Number(Boolean(a.general))||a.brand.localeCompare(b.brand,'en')||a.company.localeCompare(b.company,'zh-CN'))
const agents=rows.filter(x=>x.type==='厂家列名')
const stats={date:checked,records:rows.length,...channelStats(rows),
  manufacturers:new Set(agents.map(r=>r.brand)).size,
  productPages:new Set(rows.filter(r=>r.type==='国内商品页').map(r=>r.sku)).size,
  blocked:rows.filter(r=>r.type==='地区限制').length,
  supplierStatements:rows.filter(r=>r.type==='供应商目录').length}
console.log(JSON.stringify(stats))
mkdirSync('build',{recursive:true})
for(const [key,table] of [
  ['China-channels',channelExport(sorted,checked,true)],
  ['China-companies',companyExport(sorted,checked,true)],
  ['China-prices',buyExport(JSON.parse(readFileSync('src/catalog.json')).map(p=>buyBook(p,{rows,checked},{},checked)))],
  ['China-platforms',channelExport(sorted.filter(s=>s.general),checked)]
]){
 const raw=csv(table)
 const filename=key+'.csv'
 writeFileSync('build/'+filename,raw)
 console.log(createHash('sha256').update(raw).digest('hex'),filename,table.length-1)
}
