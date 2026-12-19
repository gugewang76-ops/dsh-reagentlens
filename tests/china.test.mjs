import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {findChannels,cityNames,companyExport,rowsFor,unpackChina,provinces,findItems,channelStats,channelExport,typeOrder} from '../src/china.js'
import {toolFacade} from '../src/procure.js'
import {inspectPrice,official} from '../src/prices.js'
import {csv} from '../src/core.js'
const load=x=>JSON.parse(readFileSync('src/'+x+'.json'))
const china=unpackChina(load('china')), catalog=load('catalog')
const {rows}=china
const find=(query,opts={})=>findChannels(rows,catalog,{query,...opts})
const get=sku=>catalog.find(p=>p.sku===sku)

test('directories are provenance-tagged and preserve all verified regions without personal mobiles',()=>{
  assert.equal(provinces.length,31)
  const ids=new Set()
  for(const row of rows){
    const id=[row.brand,row.company,row.sku,row.type,row.coverage].join('|')
    assert(!ids.has(id),id)
    ids.add(id)
    assert(typeOrder.includes(row.type))
    assert(row.brand&&row.company&&row.scope&&row.coverage)
    for(const link of [row.url,row.shop,row.other].filter(Boolean)){
      const u=new URL(link)
      assert(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.hash)
      assert(!/token|auth=|tracking|utm_/i.test(link))
    }
    assert.doesNotMatch(row.contact||'',/(?:^|\D)1[3-9]\d{9}(?!\d)/)
    if(row.sku)assert.equal(get(row.sku).brand,row.brand)
  }
  const stats=channelStats(rows)
  assert(stats.agents>=300&&stats.brands>=295&&stats.platforms>=15)
  assert.equal(channelExport(rows,china.checked).length,rows.length+1)
  assert(csv(channelExport(rows,china.checked)).includes('https://www.gbiosciences.com/distributors'))
  assert.equal(rows.filter(r=>r.general).length,stats.platforms)
})
test('each of the 39 catalog numbers has a China contact, never a cross-SKU promise',()=>{
  for(const p of catalog){
    const exact=rowsFor(rows,p.brand,p.sku),found=find(p.sku)
    assert(exact.length,p.sku)
    assert.deepEqual(found.map(r=>r.url),exact.map(r=>r.url),p.sku)
    for(const r of found)if(r.sku)assert.equal(r.sku,p.sku)
  }
  assert.match(find('786-572')[0].company,/武汉艾美捷/)
  assert.equal(find('786-572')[0].type,'厂家列名')
  assert.equal(find('C0750')[0].type,'国内商品页')
  assert.equal(find('P8340')[0].sku,'P8340')
  assert.equal(find('CO-RO')[0].brand,'Roche')
  assert(!find('Sigma').some(r=>r.brand!=='Sigma-Aldrich'))
  assert.equal(find('sigma')[0].type,'品牌订购')
  assert.equal(find('CST')[0].brand,'Cell Signaling Technology')
  assert(find('Abcam ab99999')[0].scope.includes('只匹配到品牌'))
  assert.equal(find('some unverified SKU').length,0)
  assert.equal(new Set(find('Micro BCA').map(r=>r.brand)).size,3)
  assert(find('Thermo Fisher 23235 Micro BCA').every(r=>r.brand==='Thermo Fisher'))
  assert.equal(findItems(catalog,'Thermo Fisher 23235 Micro BCA')[0].sku,'23235')
  assert.equal(findItems(catalog,'Micro BCA 试剂盒').length,3)
})
test('exclude out-of-territory and ineligible customer, never conflate inquiry with distribution',()=>{
  for(const province of ['陕西','甘肃','青海','宁夏','新疆']){
    const list=find('Novus',{province})
    assert(!list.some(r=>/优宁维/.test(r.company)))
    assert(list.some(r=>/西安易飞/.test(r.company)))
  }
  assert(find('Novus',{province:'广东'}).some(r=>/优宁维/.test(r.company)))
  assert(find('Novus',{province:'湖南'}).some(r=>/晶科/.test(r.company)))
  assert(!find('Novus',{province:'湖南',customer:'企业'}).some(r=>/晶科/.test(r.company)))
  assert(find('优宁维',{type:'厂家列名'}).every(r=>r.type==='厂家列名'&&!r.general))
  assert.equal(find('GenScript',{province:'江苏',type:'厂家列名'})[0].coverage,'南京及安徽')
  assert.equal(find('试剂病毒').length,0)
  assert.equal(find('Thermo Fisher',{province:'elsewhere'}).length,0)
})
test('offline China tool never sends online requests and does not return all supplier records',async()=>{
  const no=()=>assert.fail('unexpected lookup')
  const tool=toolFacade(catalog,china,no,no)
  const result=JSON.parse(await tool({query:'艾美捷',domestic:true}))
  assert(result.total>200&&result.rows.length===6)
  assert.equal(JSON.parse(await tool({query:'786-572',domestic:true})).rows[0].brand,'G-Biosciences')
  assert.equal(JSON.parse(await tool({query:'病毒感染模型',domestic:true})).rows,undefined)
  await assert.rejects(tool({query:'CST',domestic:true,province:'江苏省'}))
  assert.equal(JSON.parse(await tool({query:'unknown code',verify:true})).matched,0)
})
test('Thermo prices require same SKU, package, CNY and consistent discount',()=>{
  const text='货号 数量 23235 500 mL 货号 23235 价格（CNY) 2,252.00 飞享价 Ends: 31-Dec-2026 3,021.00 共减 769.00 Each'
  const check=s=>inspectPrice(get('23235'),s)
  assert.equal(check(text).price,3021)
  assert.equal(check(text).promo,2252)
  assert.equal(check(text.replace('飞享价','')).until,'2026-12-31')
  for(const bad of [text.replace('CNY','USD'),text.replace('500 mL','200 mL'),text.replace('769.00','777.00'),text.replaceAll('23235','23235A'),'<script>'+text+'</script>'])assert.notEqual(check(bad).state,'verified')
  const other='货号 23225 价格(CNY) 1,650.00 飞享价 飞享价 Ends: 31-Dec-2026 3,088.00 共减 1,438.00 Each 添加至购物车 数量: 1 L 试剂盒 最大浓度: BSA'
  assert.equal(inspectPrice(get('23225'),other).price,3088)
})
test('match one row, never borrow nearby price or size',()=>{
  const t='Price (USD) Qty 786-572 Micro Bicinchoninic Acid (BCA) Protein Assay 500 Assays/ 3,300 Micro-assays $289.00 786-861 Assay Buffer 250mL $74.00'
  assert.equal(inspectPrice(get('786-572'),t).price,289)
  assert(!inspectPrice(get('786-572'),t.replace('786-572','786-895')+' 786-572').price)
  assert(!inspectPrice(get('786-572'),t.replace('3,300','4,300')).price)
  assert.equal(inspectPrice(get('CW2011S'),'¥ 398.00 货号： CW2011S 规格： 1600 microplate assays or 50 tube assays').price,398)
  const beyo='<tr>P0012S BCA蛋白 200次 172.00元</tr><tr>P0012 BCA蛋白 500次 329.00元</tr>'
  assert.equal(inspectPrice(get('P0012'),beyo).price,329)
  assert.equal(inspectPrice(get('P0012S'),beyo).price,172)
})
test('host denies arbitrary domains, redirects, oversize and incorrect content types',async()=>{
  const ctrl=new AbortController()
  for(const url of ['http://example.org','https://test@www.thermofisher.cn/a','https://127.0.0.1/a','https://local.invalid/a']){
    let used=false
    await official({...get('23235'),url},ctrl.signal,()=>{used=true})
    assert(!used)
  }
  for(const headers of [{'content-type':'text/html','content-length':'99999999'},{'content-type':'application/octet-stream'}]){
    const ev=await official(get('23235'),ctrl.signal,async(url,opts)=>{
      assert.equal(opts.redirect,'error')
      assert.equal(opts.credentials,'omit')
      return new Response('23235',{headers})
    })
    assert.equal(ev.state,'failed')
  }
})

test('a foreign SKU always has a China contact but only exact evidence gets a product link',()=>{
  const exact=rows.filter(r=>r.type==='国内商品页')
  assert(new Set(exact.map(r=>r.sku)).size>=30)
  for(const entry of exact){
    assert.equal(find(entry.sku)[0].sku,entry.sku)
    assert.equal(get(entry.sku).brand,entry.brand)
  }
  assert(find('G7570').some(x=>x.sku==='G7570'&&x.url.includes('promega.com.cn')))
  assert.equal(find('786-572')[0].type,'厂家列名')
  assert.equal(find('786-572')[0].sku,undefined)
  assert(!find('Thermo Fisher 9999999').some(r=>r.sku))
  assert(!find('TCI ABC999').some(r=>r.sku))
})
test('city exclusions, territories, local listings and named offices are different',async()=>{
  const main={province:'江苏',type:'厂家列名'}
  assert(cityNames(rows,'江苏').includes('徐州'))
  assert(cityNames(rows,'江苏').includes('苏州'))
  const list=(brand,city)=>find(brand,{...main,city}).map(x=>x.company).join('/')
  assert.match(list('CST','南京'),/优宁维/)
  assert.match(list('Promega','南京'),/南京厚百/)
  assert.match(list('Huabio','徐州市'),/徐州药石/)
  assert.doesNotMatch(list('Huabio','徐州市'),/笛拜|中楚/)
  assert.doesNotMatch(list('Huabio','苏州'),/笛拜|药石/)
  assert.match(list('Proteintech','徐州'),/博立达/)
  assert.doesNotMatch(list('Proteintech','徐州'),/迅贝|麦吉科|莱弗思/)
  assert.match(list('Proteintech','苏州'),/无锡莱弗思/)
  assert.doesNotMatch(list('Proteintech','苏州'),/迅贝/)
  assert(!list('GenScript','苏州').length)
  assert(list('GenScript','南京').length)
  assert(find('GenScript',{province:'安徽'}).some(x=>x.company.includes('通震宇')))
  assert.equal(list('TCI','广州'),'')
  assert(!find('Abbkine',{customer:'企业',type:'厂家列名'}).length)
  const tool=toolFacade(catalog,china,()=>assert.fail(),()=>assert.fail())
  const answer=JSON.parse(await tool({query:'华安生物',domestic:true,province:'江苏',city:'苏州市'}))
  assert(answer.rows.some(x=>x.company.includes('亿邦')))
  assert(!answer.rows.some(x=>x.company.includes('笛拜')))
  assert(JSON.parse(await tool({query:'华安生物',domestic:true,province:'江苏',city:'未知地名'})).notice)
})
test('company and province variants do not inflate brand relationships',()=>{
  const agents=rows.filter(x=>x.type==='厂家列名')
  const stats=channelStats(rows)
  assert.equal(stats.links,new Set(agents.map(r=>JSON.stringify([r.company,r.brand]))).size)
  assert(stats.links<stats.placements)
  assert.equal(find('TCI',{type:'厂家列名'}).length,51)
  assert.equal(find('梯希爱',{type:'厂家列名'}).length,51)
  assert(find('TCI',{province:'江苏'}).some(r=>r.company.includes('星科元')&&r.local))
  assert(find('SCBT').length&&find('SCBT')[0].brand==='Santa Cruz Biotechnology')
  assert.equal(find('',{type:'综合渠道'}).length,stats.platforms)
  assert(find('Casmart').some(r=>r.general))
  assert(find('安捷伦').some(r=>r.type==='机构采购'&&!r.general))
  assert(find('百灵威').some(r=>r.type==='厂家列名'&&r.brand==='TCI'))
  assert(find('艾美捷').some(r=>r.type==='供应商目录'))
  assert(find('基因有限公司').some(r=>r.type==='厂家列名'&&r.brand==='LICORbio'))
})

test('company export merges repeated regions while keeping contacts and distinct limitations',()=>{
  const table=companyExport(rows,china.checked)
  assert.equal(table.length,channelStats(rows).agents+1)
  assert.equal(new Set(table.map(r=>r[0])).size,table.length)
  assert(!table.some(r=>r[0].includes('丁香通')))
  const amy=table.find(r=>r[0].includes('武汉艾美捷'))
  assert(amy[1].includes('G-Biosciences')&&!amy[1].includes('TCI'))
  assert.match(amy[5],/gbiosciences.com/)
  assert.match(csv(table),/^\uFEFF/)
  assert(Math.max(...table.flat().map(x=>x.length))<32000)
  assert.equal(companyExport(find('Abbkine',{customer:'企业'}),china.checked).length,1)
})

test('an overseas price never turns a China restriction into an offer',async()=>{
  const list=find('23209')
  assert.equal(list[0].type,'地区限制')
  assert.equal(list[0].sku,'23209')
  assert.match(list[0].scope,/无法订购/)
  assert(list.every(r=>r.type!=='国内商品页'))
  assert(find('56396').some(x=>x.type==='国内商品页'))
  assert(!find('23235').some(x=>x.type==='地区限制'))
  assert(!find('Thermo Fisher',{type:'品牌订购'}).some(x=>x.sku))
  const tool=toolFacade(catalog,china,()=>assert.fail(),()=>assert.fail())
  assert.equal(JSON.parse(await tool({query:'23209',domestic:true})).rows[0].type,'地区限制')
})

test('regional query locations are preserved without inferring province-wide distribution',()=>{
 const f=city=>find('ABclonal',{province:'江苏',city})
 assert(f('南京').some(x=>x.type==='品牌订购'&&x.company.includes('南京分公司')))
 assert(!f('南京').some(x=>x.company.includes('苏州')))
 assert(f('苏州').some(x=>x.company.includes('简舟')))
 assert(!f('苏州').some(x=>x.company.includes('南京')))
 assert(!f('盐城').some(x=>x.type==='厂家列名'))
 assert(f('盐城').some(x=>x.type==='品牌查代理'))
 assert(find('Gibco').every(r=>!r.sku))
 assert(find('Gibco').some(r=>r.scope.includes('品牌集团')))
 assert(!find('ABclonal',{type:'厂家列名'}).some(x=>x.company.includes('爱博泰克')))
})

test('retired, redirected and unconfirmed stores are not presented as current seller links',()=>{
 const current=rows.flatMap(r=>[r.url,r.shop,r.other].filter(Boolean)).join(' ')
 assert.doesNotMatch(current,/bio-rad-china[.]com|www[.]casmart[.]com[.]cn|bio-city[.]net|labmai[.]com|arts\/39\/CN/)
 assert(find('来买云').some(r=>r.example&&r.scope.includes('机构应用案例')))
 assert(find('Abbkine').some(r=>r.url.endsWith('/pages/distributor')))
 assert(!find('Abbkine').some(r=>r.type==='厂家列名'))
 assert(find('BioLegend').some(r=>r.company.includes('达科为')&&r.type==='供应商目录'))
 assert(!find('BioLegend',{province:'四川'}).some(r=>r.company.includes('华雅思创')))
 assert(!find('BioLegend',{type:'厂家列名'}).length)
})
