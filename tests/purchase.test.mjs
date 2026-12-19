import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {quotes} from '../index.js'
import {unpackChina,findItems} from '../src/china.js'
import {keyOf,csv} from '../src/core.js'
import {buyBook,buyExport,marketPages,compareGroup,receiptProduct,brandOnly,compactMarket,stockText,beijingDay} from '../src/sourcing.js'
import {compareReports} from '../src/reports.js'
import {inspectSource,domesticPage} from '../src/cn-live.js'
import {inspectPrice,official,checkPage} from '../src/prices.js'
import {toolFacade} from '../src/procure.js'
import {createRunner} from '../src/fast.js'
import {collectCards} from '../src/cards.js'
import {briefing} from '../src/model.js'
const load=f=>JSON.parse(readFileSync('src/'+f+'.json','utf8'))
const products=load('catalog'), china=unpackChina(load('china')),sources=load('commercial')
const get=sku=>products.find(p=>p.sku===sku)
const offline=(sku,filters={},day=sources.checked)=>buyBook(get(sku),china,filters,day)
const data=(sku,site,code)=>marketPages(get(sku),china).find(x=>x.site===site&&(!code||code===x.code))
const tr=v=>'<table><tr><td>'+v+'</td></tr></table>'
const sig=new AbortController().signal
const html=text=>new Response(text,{headers:{'content-type':'text/html'}})
const date='2026-12-18T09:08:07.000Z'
const today='2026-12-18'
const one=(price,company='b')=>({brand:'Thermo Fisher',sku:'23225',size:'1 L',market:'CN',currency:'CNY',price,company,state:'verified',day:today})
const compare=(...entries)=>compareGroup(entries,today)
test('each product has local coverage or a restriction with no invented price',()=>{
  const books=products.map(p=>offline(p.sku))
  assert(books.every(b=>b.offers.length||b.agents.length||b.warning))
  assert.equal(books.find(b=>b.sku==='23209').groups.length,0)
  assert.match(offline('23209').warning.scope,/无法订购/)
  for(const id of ['786-572','C0750','1044006','56396','CO-RO']){
    assert(offline(id).offers.every(r=>r.price==null&&r.promo==null))
  }
  assert.equal(offline('786-572').agents[0].via,'单位直联')
  assert.match(offline('786-572').agents[0].contact,/amyjet/)
  assert.match(offline('786-572').agents[0].shop,/G-Biosciences/)
  assert.match(offline('P0012S').offers[0].contact,/order@beyotime.com/)
  assert.equal(offline('23225').groups[0].comparison.spread,81)
  assert.equal(offline('23225').groups[0].comparison.deal.price,1650)
  assert.equal(offline('94052300').groups[0].comparison.spread,89.24)
  assert.equal(offline('94052300').groups[0].comparison.deal.save,547.5)
  assert.equal(offline('G7570').groups[0].comparison.best,837)
  const cells=buyExport(books)
  assert(cells.every(row=>row.length===cells[0].length))
  assert.match(csv(cells),/待询价/)
  assert.match(csv(cells),/原厂|厂家列名/)
})
test('registration is unique by product, pack, seller and code, no private contacts or runtime URLs',()=>{
  const all=products.flatMap(p=>marketPages(p,china))
  assert.equal(all.length,sources.pages.length)
  assert.equal(all.length,new Set(all.map(r=>r.id)).size)
  for(const row of all){
    assert(row.sku&&row.channel.company&&row.channel.contact)
    assert.doesNotMatch(JSON.stringify(row),/\b1[3-9]\d{9}\b|sessionid|token=|utm_/i)
    const url=new URL(row.url)
    assert(url.protocol==='https:'&&!url.port&&!url.password&&!url.username&&!url.hash)
    assert(row.packs.every(b=>b.additional||get(row.sku).packs.some(p=>p.size===b.size)),row.id)
  }
  assert.equal(marketPages({...get('23225'),brand:'Cayman Chemical'},china).length,0)
})
test('verified inventory and regional distributors honour the same location and buyer type as the panel export',()=>{
  const chosen=offline('G7570',{province:'北京'})
  assert.equal(chosen.agents.length,1)
  assert.equal(chosen.agents[0].via,'单位总机或业务联络')
  assert.match(chosen.agents[0].contact,/010-82349466/)
  assert.match(chosen.agents[0].contactUrl,/bjlalb/)
  assert.match(chosen.agents[0].office.contact,/010-58256268/)
  assert(chosen.offers.find(x=>x.via==='平台客服'&&x.stock==='100'&&x.business.contact==='010-88636853'))
  const other=offline('G7570',{province:'江苏'})
  assert(other.filtered)
  assert.doesNotMatch(csv(buyExport([other])),/百盈利创|北京照生/)
  assert.equal(brandOnly(china,'CST 2118',{province:'江苏',city:'南京'}).some(r=>/优宁维/.test(r.company)),true)
  assert(brandOnly(china,'Promega ABC001').every(r=>!r.sku))
  assert.equal(brandOnly(china,'病原体').length,0)
  assert.equal(brandOnly(china,'Totally unlisted XYZ').length,0)
  assert.match(stockText('9999'),/占位/)
})
test('group prices in integer fen and exclude conditional offer, foreign currency, duplicates and nonmatching packs',()=>{
  const a={...one(1061.24,'a'),promo:424.50,until:'2026-12-31'},b=one(972)
  const c=compare(a,b)
  assert.equal(c.best,972)
  assert.equal(c.spread,89.24)
  assert.equal(c.count,2)
  assert.equal(c.deal.save,547.5)
  for(const diff of [{currency:'JPY'},{market:'US'},{state:'unread'},{state:'snapshot'},{stock:'0'},{stock:'无货'},{locked:true},{price:0},{price:-1},{price:0.001},{price:NaN},{price:Infinity},{blocked:true},{company:'a'}]){
    assert.equal(compare(a,{...b,...diff}).count,1)
  }
  for(const diff of [{size:'2 L'},{brand:'other'},{sku:'23225X'}])assert.equal(compare(a,{...b,...diff}).count,0)
  assert.equal(compare({...a,until:'2026-12-17'},b).deal,undefined)
  assert.equal(compare(a,{...b,day:'2026-12-17'}).count,1)
  assert.equal(compare(a,{...b,price:a.price}).suppliers.length,2)
  assert.equal(offline('23225',{},'2027-01-01').offers.some(x=>x.promo),false)
  assert.equal(offline('23225',{},'2027-01-30').groups[0].comparison.count,0)
  assert.equal(beijingDay(Date.parse('2026-12-31T16:00:01Z')),'2027-01-01')
})
test('supplier-specific codes resolve only when listed, sizes sort separately, no made-up RMB currency',()=>{
  assert.equal(findItems(products,'P8340-5ML')[0].sku,'P8340')
  assert.equal(findItems(products,'P8340-5MG').length,0)
  assert.equal(findItems(products,'PHR1004-1G')[0].sku,'PHR1004')
  assert.deepEqual(offline('P8340').groups.map(g=>[g.size,g.comparison.best]),[['1 mL',937.21],['5 mL',3330.71]])
  assert.deepEqual(offline('60004-1-Ig').groups.map(g=>g.comparison.best),[2498,1078])
  assert.equal(offline('S3017').offers[0].price,undefined)
  assert.equal(offline('S3017').offers[0].display,447)
})
test('supplier tables require the exact visible seller, SKU, brand and package in the matching row',()=>{
  const info='宝信生物科技（新疆）有限公司 货号：23227/23225 品牌：ThermoFisher SKU 包装规格 单位 目录价'
  const row=tr('23225 1 L 盒 ￥3007.00 请登录 请登录 - +')
  const other=tr('23227 500 mL 盒 ¥1868.00 请登录 请登录 - +')
  const parse=s=>inspectSource(data('23225','baoxin'),s)
  assert.equal(parse(info+row+other).packs[0].price,3007)
  for(const bad of [row+other,info+other,info+row+row,info+row.replace('23225','23225B'),info+row.replace('1 L','10 L'),info+row.replace('￥','$'),info+'<script>'+row+'</script>',info+row.replace('3007.00','-0.1'),info+'<!--'+row+'-->'])assert(!parse(bad).packs)
  const table='北京赛谱乐仪器有限公司 赛默飞 产品代码 品名 规格 报价'+tr('94052300 FT 200ul 10x96支/盒 ¥972')
  const tip=t=>inspectSource(data('94052300','simplab'),t)
  assert.equal(tip(table).packs[0].price,972)
  assert.equal(tip(table.replace('10x96','5x96')).packs,undefined)
})
test('marketplace detail ignores hidden carts, requires company area SKU and size, and shows zero or ambiguous stock honestly',()=>{
  const r=data('23225','zhuoyi')
  const text='<div data-price="1">广州市卓一生物科技有限公司 收藏店铺 价格: 登录可见 货号：23225 CAS号： 选择规格: 1 L 品牌：赛默飞(ThermoFisher) 说明书下载 区域：全国 货期：1周内 库存：999 </div>'
  const inspect=t=>inspectSource(r,t)
  const p=inspect(text).packs[0]
  assert(p.locked&&!p.price&&p.stock==='999'&&p.lead==='1周内')
  assert.equal(inspect(text.replace('库存：999','库存：0')).packs[0].stock,'0')
  assert.equal(inspect(text.replace('登录可见','¥ 2,500')).packs[0].price,2500)
  for(const bad of [text.replace('赛默飞','另一品牌'),text.replace('1 L','500 mL'),text.replace('全国','北京'),text.replace('23225','23225B'),text.replace('卓一','卓二'),text+'该商品已下架'])assert(!inspect(bad).packs)
})
test('non-RMB numerals are not promoted, and adjacent package prices are never swapped',()=>{
  const info='艾美捷 供应商 Proteintech 产品货号 60004-1-Ig 产品报价 ¥1078/50ul ¥2498/150ul 产品说明书'
  const r=data('60004-1-Ig','amy')
  assert.deepEqual(inspectSource(r,info).packs.map(t=>t.price),[2498,1078])
  assert.equal(inspectSource(r,info.replace('150ul','1150ul')).packs.length,1)
  assert(!inspectSource(r,info.replace('Proteintech','Other brand')).packs)
  const china='目录号：S3017 Purity 规格 价格 库存 购买数量 '+tr('50mg 447 现货 0 1 2 3')+tr('1g 1970 现货 0 1 2 3')
  const s=inspectSource(data('S3017','selleck'),china)
  assert.equal(s.packs[0].display,447)
  assert.equal(s.packs[0].price,undefined)
  assert.equal(s.packs[1].stock,'现货')
  const form='无锡莱弗思生物实验器材有限公司 Protease Inhibitor Cocktail 市场价:937.21 VIP售价: ¥100.00 型号: 品牌:Merck-Sigma 货号:P8340-1ML 规格:1ML 存储条件: 供货时间:现货 '
  assert.equal(inspectSource(data('P8340','life','P8340-1ML'),form).packs[0].price,937.21)
  assert(!inspectSource(data('P8340','life','P8340-5ML'),form).packs)
  assert(!inspectSource(data('P8340','life','P8340-1ML'),form.replace('1ML 存','5ML 存')).packs)
})
test('official units require evidence of equivalence and sales arithmetic',()=>{
 const text='ATP 含量测定试剂盒,200-1000 次检测 货号 数量 A22066 1 Kit 货号 A22066 价格(CNY) 4,069.00 飞享价 Ends: 31-Dec-2026 5,573.00 共减 1,504.00 Each'
 assert.equal(inspectPrice(get('A22066'),text).price,5573)
 assert(!inspectPrice(get('A22066'),text.replace('1000','2000')).price)
 const t='带滤芯移液器吸头 货号 94052300 价格(CNY) 424.50 飞享价 Ends: 31-Dec-2026 1,061.24 共减 636.74 Case of 960 添加至购物车 容积(公制): 200 &mu;L 长度'
 assert.equal(inspectPrice(get('94052300'),t).promo,424.5)
 assert(!inspectPrice(get('94052300'),t.replace('Case of 960','Case of 96')).price)
 assert(!inspectPrice(get('94052300'),t.replace('200','500')).price)
 const cw='¥ 398.00 货号： CW2011S 规格： 1600 microplate assays or 50 tube assays 数量: - + [ 现货 ] 加入购物车'
 assert.equal(inspectPrice(get('CW2011S'),cw).stock,'现货')
 assert.equal(inspectPrice(get('CW2011S'),cw.replace('数量:','另一项 数量:')).stock,undefined)
})
test('failed streams cannot hold a batch open and shared official pages are read just once',async()=>{
 let n=0
 const pages=new Map()
 const request=async()=>{
   n++
   const never={cancel(){return new Promise(()=>{})}}
   return {status:403,headers:new Headers(),body:never}
 }
 let timeout
 try{
   const results=await Promise.race([
    Promise.all([official(get('P0012'),sig,request,pages),official(get('P0012S'),sig,request,pages)]),
    new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('403 stalled')),700)})
   ])
   assert(results.every(r=>r.state==='failed'&&r.note.includes('403')))
   assert.equal(n,1)
   const stuck=await checkPage('https://www.cwbio.com/test',sig,()=>new Promise(()=>{}),new Set(['www.cwbio.com']),()=>assert.fail(),true,25)
   assert.equal(stuck.state,'failed')
   assert.match(stuck.note,/超时/)
 }finally{clearTimeout(timeout)}
 const links=new Map()
 const ok=async()=>{n++;return html(tr('P0012 蛋白 500次 329元')+tr('P0012S 蛋白 200次 172元'))}
 const reads=await Promise.all(['P0012','P0012S'].map(s=>official(get(s),sig,ok,links)))
 assert.deepEqual(reads.map(o=>o.price),[329,172])
 assert.equal(n,2)
})
test('supplier transport rejects unrelated hosts, credentials, redirects and oversized or mislabeled responses',async()=>{
 const src=data('23225','baoxin')
 let seen=0
 for(const u of ['https://127.0.0.1/','https://www.amyjet.com.example.com','https://u@baoxinbio.com.cn/test','http://baoxinbio.com.cn','https://baoxinbio.com.cn:8000']){
   const r=await domesticPage({...src,url:u},sig,async()=>{seen++;return html('')})
   assert.equal(r.state,'failed')
 }
 assert.equal(seen,0)
 for(const response of [new Response('hi',{status:302}),new Response('hi',{headers:{'content-type':'text/html','content-length':'2500000'}}),Response.json({})]){
   const r=await domesticPage(src,sig,async(url,options)=>{
      assert.equal(url,src.url)
      assert(options.credentials==='omit'&&options.referrerPolicy==='no-referrer'&&options.redirect==='error')
      return response
   })
   assert(r.state==='failed'&&!r.packs)
 }
 await assert.rejects(domesticPage(src,AbortSignal.abort(),()=>assert.fail()))
})
test('a failed online check cannot promote stale cached prices, and commercial pages never enter the one-shot prompt',async()=>{
  let shops=0,bad=false
  const price=async()=>bad?{state:'failed',date}:{state:'verified',price:3088,date}
  const supplier=async d=>{
    shops++
    if(bad)throw Error('unavailable')
    return {state:'verified',date,packs:d.packs}
  }
  const lookup=async()=>JSON.stringify({literature:{results:[],hitCount:1}})
  const host={agentDefaultModel:{currentSelection:()=>({model:'demo'})},llm:{prepareCall(){assert.fail()}}}
  const run=createRunner({host,products,china,evidence:[],lookup,price,supplier})
  const input={op:'products',keys:[keyOf(get('23225'))],noTicket:true}
  const result=await run(input)
  assert.equal(shops,3)
  const b=buyBook(result.rows[0],china,{},today)
  assert.equal(b.groups[0].comparison.best,3007)
  assert.doesNotMatch(JSON.stringify(briefing(result)),/baoxinbio|beyomall@|广州威佳|宝信生物|3007/)
  await run(input)
  assert.equal(shops,3)
  bad=true
  const f=buyBook((await run({...input,refresh:true})).rows[0],china,{},today)
  assert(f.offers.every(o=>!o.price&&!o.stock&&o.state==='unread'))
  assert.equal(f.groups[0].comparison.count,0)
  assert(f.offers.some(o=>o.history?.price===3007))
  await run(input)
  assert.equal(shops,9)
})
test('verified conversation receipt includes China by default, applies filters and restores only trusted links',async()=>{
 const p=get('23225')
 const run=async args=>({rows:[{...p,reviewed:[],lit:{results:[]},market:marketPages(p,china).map(d=>({id:d.id,state:'verified',date,packs:d.packs})),current:{state:'verified',price:3088,promo:1650,until:'2026-12-31',date}}]})
 const tool=toolFacade(products,china,run,()=>assert.fail())
 const value=await tool({query:'23225',verify:true})
 const packet=JSON.parse(value)
 assert.equal(packet.chinaReceipt,1)
 const entry=packet.products[0]
 assert.equal(entry.domestic.cny[0].entries.length,4)
 const b=buyBook(receiptProduct(entry,p,china),china,{},today)
 assert.equal(b.groups[0].comparison.spread,81)
 const block={kind:'tool-result',seq:10,name:'reagent_lookup',content:[{type:'text',text:value}]}
 assert.equal(collectCards([{root:block}])[0].kind,'cn-routes')
 const seller=entry.domestic.cny[0].entries.find(e=>e.id==='baoxin-23225')
 seller.url='javascript:alert(1)'
 seller.contact='fake'
 const checked=buyBook(receiptProduct(entry,p,china),china,{},today)
 assert(!JSON.stringify(checked).includes('javascript:'))
 assert(!JSON.stringify(checked).includes('fake'))
 assert.equal(checked.groups[0].comparison.count,1)
 assert.equal(receiptProduct({...entry,url:'https://other.example'},p,china),null)
 assert.equal(collectCards([{root:{...block,name:'other'}}]).length,0)
 const unlisted=JSON.parse(await tool({query:'Promega XYZ77',verify:true,province:'北京'}))
 assert.equal(unlisted.matched,0)
 assert.equal(unlisted.subject,'Promega')
 assert(!unlisted.domestic.rows.some(r=>r.sku))
})
test('conversation contributions never merge with automatic quotes, or across terms, dates and availability',async()=>{
  const a={name:'目录外普通试剂',brand:'Example',sku:'E100',size:'1 mL',currency:'CNY',price:299.9,region:'CN',date:today,
    source:'https://example.org/1',note:'税运待确认',seller:'甲公司',contact:'sales@example.org',basis:'公开标价'}
  const b={...a,price:244.11,source:'https://example.org/2',seller:'乙公司',lead:'一周',stock:'页面称现货'}
  const r=JSON.parse(await quotes({offers:[a,b]}))
  assert.equal(r.offers[0].difference,55.79)
  assert.equal(r.offers[1].difference,0)
  assert.equal(r.offers[1].groupMin,244.11)
  for(const diff of [{source:a.source},{basis:'协议价'},{stock:'缺货'},{note:'会员价有条件'},{basis:'区间价'},{date:'2026-12-17'},{size:'500 mL'},{seller:'甲公司'},{region:'JP'},{currency:'JPY'},{sku:'E-100'},{brand:'Other'}]){
    assert.equal(compareReports([a,{...b,...diff}])[0].difference,undefined)
  }
  await assert.rejects(quotes({offers:[{...a,contact:'13800000000'}]}))
  await assert.rejects(quotes({offers:[{...a,seller:'http://anywhere'}]}))
})

test('brand-qualified search rejects unrelated catalog hits even if the SKU collides',async()=>{
  for(const q of ['Cayman 23235','Cayman Chemical 23235','开曼 23235','Abcam 23225','TCI C0750','Promega 23235','Abnova P8340-5ML']){
    assert.equal(findItems(products,q).length,0,q)
  }
  for(const p of products){
    assert.equal(findItems(products,p.brand+' '+p.sku)[0].sku,p.sku)
    assert.equal(findItems(products,p.sku)[0].sku,p.sku)
  }
  const tool=toolFacade(products,china,()=>assert.fail(),()=>assert.fail())
  const r=JSON.parse(await tool({query:'23235',manufacturer:'Cayman',verify:true}))
  assert.equal(r.matched,0)
  assert(!JSON.stringify(r).includes('thermofisher'))
  const also=JSON.parse(await tool({query:'23235',manufacturer:'Cayman',domestic:true}))
  assert(!JSON.stringify(also).includes('thermofisher'))
})
test('public link rendering is confined to approved product pages, keeps arbitrary URLs as text',async()=>{
  const {publicSellerPage}=await import('../src/reports.js')
  const good='https://www.thermofisher.cn/order/catalog/product/cn/zh/23225'
  assert.equal(publicSellerPage(good),good)
  assert.equal(publicSellerPage(data('23225','baoxin').url),data('23225','baoxin').url)
  for(const uri of ['https://example.org/store',good+'?next=https://example.org',good.replace('.cn/','.cn.evil.test/'),good.replace('www','u@www'),'javascript:alert(1)',good+'/../../admin',good+'#token',null])assert(!publicSellerPage(uri))
})
test('registered contact proof remains separate from business claims and brand help desk',()=>{
 const books=products.map(p=>offline(p.sku))
 const agents=books.flatMap(b=>b.agents)
 const direct=agents.find(a=>a.company.startsWith('无锡莱弗思'))
 assert(direct.contact.includes('400-052-8808')&&direct.office.contact!==direct.contact)
 assert.match(direct.business.url,/lifesbiology/)
 assert.match(direct.url,/ptgcn/)
 assert(agents.filter(o=>o.business).every(o=>o.business.kind&&o.business.url.startsWith('https://')))
 const f=agents.find(a=>!a.business&&a.via==='品牌转询')
 assert(f.contact===f.office.contact)
 const all=buyExport(books)
 assert(all.every(row=>row.length===34))
})

test('link to check authorisation is separate from dealers and contact evidence',()=>{
  const b=offline('23225')
  assert.equal(b.authorization,'https://channelloa.thermofisher.com.cn/verification')
  assert.equal(b.agents.length,0)
  const w=b.offers.find(o=>o.company==='广州威佳科技有限公司')
  assert.equal(w.via,'平台客服')
  assert.equal(w.business.contact,'020-84224925')
  assert.match(w.business.kind,/待确认/)
  assert.equal(offline('G7570').authorization,undefined)
  assert(buyExport([b]).slice(1).every(r=>r.at(-1)===b.authorization))
})
test('legacy running host without merchant receipts never mixes in the cached seller prices',()=>{
  const p=get('23225')
  const b=buyBook({...p,current:{state:'verified',price:3088,date}},china,{},today)
  assert.equal(b.legacy,true)
  assert.equal(b.groups[0].comparison.count,1)
  assert.equal(b.groups[0].comparison.best,3088)
  assert.equal(b.offers.filter(o=>o.state==='unread').length,3)
  assert.equal(b.offers.some(o=>o.price===3007||o.state==='snapshot'),false)
  assert.equal(offline('23225').legacy,false)
  assert.equal(offline('23225').groups[0].comparison.count,2)
})
test('exact 96 x 10 sealed tips: short promotion with no deadline is separate from list price',()=>{
  const p=get('FTIP620-10bxs')
  const raw=tr('FTIP620-10bxs BeyoGold™无菌盒装吸头(1-200μl, 黄色) 促 96个/盒，10盒/箱 <div>88.00元</div> <div style="text-decoration:line-through">120.00元</div> 加入购物车')
  const seen=inspectPrice(p,raw)
  assert.equal(seen.price,120)
  assert.equal(seen.promo,88)
  assert.equal(seen.undated,true)
  const b=buyBook({...p,current:{...seen,date},market:[]},china,{},today)
  assert.equal(b.groups[0].comparison.best,120)
  assert.equal(b.groups[0].comparison.deal,undefined)
  assert.equal(b.offers[0].promo,88)
  assert.match(csv(buyExport([b])),/未注明，另核/)
  for(const bad of [raw+raw,raw.replace('10盒/箱','50盒/箱'),raw.replace('line-through','none'),raw.replace('88.00','150.00'),raw.replace('10bxs','50bxs')])assert.equal(inspectPrice(p,bad).price,undefined)
  const plain=raw.replace('促 ','').replace(/<div>88.00元<\/div> <div style="text-decoration:line-through">/,'<div>')
  assert.equal(inspectPrice(p,plain).price,120)
})
test('single plate price requires the per-bag amount to agree, no multi-pack spillover',()=>{
  const p=get('FPT010')
  const raw=tr('FPT010 96孔板(平底, 带盖) 5.70元/个 1个/袋 5.70元/袋 加入购物车')
  assert.equal(inspectPrice(p,raw).price,5.7)
  for(const bad of [raw.replace('1个/袋','10个/袋'),raw.replace('5.70元/袋','57元/袋'),raw.replace('FPT010','FPT011'),raw+raw])assert.equal(inspectPrice(p,bad).price,undefined)
})

test('domestic brand routing accepts code-first or joined text, never admits a conflicting match',()=>{
 for(const q of ['CST2118','2118 CST','CST-2118','CST #2118','GAPDH 2118 CST']){
   assert.equal(findItems(products,q).length,0)
   const channels=brandOnly(china,q)
   assert(channels.length>60,q)
   assert(channels.every(r=>r.brand==='Cell Signaling Technology'&&!r.sku))
 }
 assert.equal(brandOnly(china,'5000006 Bio-Rad')[0].brand,'Bio-Rad')
 assert.equal(brandOnly(china,'Abcam抗体')[0].brand,'Abcam')
 assert.equal(brandOnly(china,'Abcam CST 2118').length,0)
 for(const q of ['赛默飞23227','赛默飞货号23227','23227 Thermo Fisher','Pierce 23227'])assert.deepEqual(findItems(products,q).map(p=>p.sku),['23227'])
 assert.equal(findItems(products,'Gibco23225').length,0)
 assert.equal(findItems(products,'23225B').length,0)
})
test('verified order suffixes stay first even in groups without visible prices',()=>{
 for(const [code,size] of [['PHR1005-10G','10 g'],['C0750-1KG','1 kg'],['C0750-100G','100 g']]){
   const b=buyBook(findItems(products,code)[0],china,{order:code},today)
   assert.equal(b.groups[0].requested,true)
   assert.equal(b.groups[0].size,size)
   assert.equal(b.groups[0].comparison.count,0)
 }
})
test('same merchant page, two full kit codes and separate 1 L and 500 mL prices',()=>{
 const detail='宝信生物科技（新疆）有限公司 货号：23227/23225 品牌：ThermoFisher SKU 包装规格 单位 目录价'
 const one=tr('23225 1 L 盒 ￥3007.00 请登录 请登录 - +')
 const half=tr('23227 500 mL 盒 ￥1868.00 请登录 请登录 - +')
 const parse=(code,t)=>inspectSource(data(code,'baoxin'),detail+t)
 assert.equal(parse('23227',one+half).packs[0].price,1868)
 assert.equal(parse('23225',one+half).packs[0].price,3007)
 assert(!parse('23227',one+half.replace('500 mL','250 mL')).packs)
 const kit=offline('23227')
 assert.equal(kit.groups[0].comparison.best,1868)
 assert.equal(kit.groups[0].comparison.spread,51)
 assert.equal(kit.groups[0].comparison.deal.price,890)
})
test('two supplier items on one quotation sheet are downloaded once, with unit and length checks',async()=>{
 const table='北京赛谱乐仪器有限公司 赛默飞 产品代码 品名 规格 报价'+tr('94052000 盒装管嘴(无菌,带滤芯) FT 10ul 10x96支/盒 ¥1,699')+tr('94052100 盒装管嘴(无菌,带滤芯,CE认证) FT 10ul(10x96支/盒) ¥863')
 let n=0
 const getPage=async()=>{n++;return html(table)}
 const pages=new Map()
 const [a,b]=await Promise.all(['94052000','94052100'].map(id=>domesticPage(data(id,'simplab'),sig,getPage,pages)))
 assert.equal(n,1)
 assert.deepEqual([a.packs[0].price,b.packs[0].price],[1699,863])
 for(const v of [table.replaceAll('10ul','100ul'),table.replaceAll('10x96','10x95'),table.replace('94052100','94052000')])assert(!inspectSource(data('94052100','simplab'),v).packs)
 const orig='带滤芯移液器吸头 货号 94052100 价格(CNY) 942.04 Case of 960 添加至购物车 容积(公制): 10 μL 长度(公制): 5.2cm'
 assert.equal(inspectPrice(get('94052100'),orig).price,942.04)
 assert(!inspectPrice(get('94052100'),orig.replace('5.2cm','3.2cm')).price)
 assert(!inspectPrice(get('94052100'),orig.replace('960','270')).price)
})
test('published coverage based on the dated snapshot, with no cross-pack or duplicate-vendor counting',()=>{
 const books=products.map(p=>offline(p.sku))
 const groups=books.flatMap(b=>b.groups)
 assert.equal(books.filter(b=>b.groups.some(g=>g.comparison.count)).length,29)
 assert.equal(groups.filter(g=>g.comparison.count).length,31)
 assert.equal(groups.filter(g=>g.comparison.count>1).length,9)
 assert.equal(buyExport(books).length,194)
})

test('targeted retry repeats only the missed quote, keeps timestamps and expires the first ticket',async()=>{
 const calls={merchant:[],paper:0,official:0}
 let up=false
 const host={agentDefaultModel:{currentSelection:()=>({model:'trial'})}}
 const run=createRunner({host,products,china,evidence:[],
    model:async()=>assert.fail('unexpected model request'),
    price:async()=>{calls.official++;return {state:'verified',date,price:3088}},
    supplier:async d=>{calls.merchant.push(d.site);if(d.site==='baoxin'&&!up)return {state:'failed',date};return {state:'verified',date,packs:d.packs}},
    lookup:async()=>{calls.paper++;return JSON.stringify({literature:{hitCount:1,results:[]}})}
 })
 const first=await run({op:'products',keys:[keyOf(get('23225'))]})
 assert.equal(first.retryCount,1)
 assert.equal(first.requests,5)
 assert.equal(calls.merchant.length,3)
 assert.equal(buyBook(first.rows[0],china,{},today).groups[0].comparison.count,1)
 up=true
 const again=await run({op:'retryPurchase',ticket:first.ticket,keys:['fake'],url:'https://example.org/'})
 assert.equal(again.requests,1)
 assert.equal(again.reused,4)
 assert.equal(again.retryCount,0)
 assert.equal(again.rows[0].current.reused,true)
 assert.equal(again.rows[0].current.date,date)
 assert.equal(again.rows[0].lit.checkedAt,first.rows[0].lit.checkedAt)
 assert(!first.rows[0].current.reused)
 assert.equal(calls.merchant.length,4)
 assert.equal(calls.merchant.at(-1),'baoxin')
 assert.equal(calls.paper,1)
 assert.equal(calls.official,1)
 const restored=buyBook(again.rows[0],china,{},today)
 assert.equal(restored.groups[0].comparison.spread,81)
 assert.equal(restored.offers.filter(o=>o.reused).length,3)
 const file=csv(buyExport([restored]))
 assert.match(file,/复用上次核对/)
 assert.match(file,/本轮核对/)
 await assert.rejects(run({op:'retryPurchase',ticket:first.ticket}))
 await assert.rejects(run({op:'synthesize',ticket:first.ticket}))
 await assert.rejects(run({op:'retryPurchase',ticket:again.ticket}))
})
test('retry verifies a single failed official price without repeating a shared quotation sheet or a failed paper search',async()=>{
 let priceCalls=0,shopCalls=0,litCalls=0
 const host={agentDefaultModel:{currentSelection:()=>({})}}
 const run=createRunner({host,products,china,evidence:[],
    model:async()=>assert.fail('unexpected model call'),
    price:async p=>{priceCalls++;return p.sku==='94052300'&&priceCalls<=2?{state:'partial',date}:{state:'verified',date,price:p.packs[0].price}},
    supplier:async d=>{shopCalls++;return {state:'verified',date,packs:d.packs}},
    lookup:async()=>{litCalls++;return JSON.stringify({literatureError:'test'})}
 })
 const first=await run({op:'products',keys:['94052300','94052100'].map(id=>keyOf(get(id)))})
 assert.equal(first.retryCount,1)
 const last=await run({op:'retryPurchase',ticket:first.ticket})
 assert.equal(last.requests,1)
 assert.equal(last.retryCount,0)
 assert.equal(litCalls,2)
 assert.equal(shopCalls,2)
 assert.equal(priceCalls,3)
 assert.equal(last.rows[0].current.price,1061.24)
 assert.equal(last.rows[1].current.reused,true)
 await assert.rejects(run({op:'retryPurchase',ticket:'invented'}))
})
test('expired and cancelled retries cannot mint new tickets or replay a prepared model request',async()=>{
 const run=createRunner({host:{agentDefaultModel:{currentSelection:()=>({})}},products,china,evidence:[],
   price:async()=>({state:'failed',date}),supplier:async()=>({state:'failed',date}),
   lookup:async()=>JSON.stringify({literature:{results:[],hitCount:1}})})
 const first=await run({op:'products',keys:[keyOf(get('23225'))]})
 assert.equal(first.retryCount,4)
 const input={op:'retryPurchase',ticket:first.ticket}
 await assert.rejects(run(input,AbortSignal.abort()))
 const now=Date.now
 try{
  Date.now=()=>now()+540000
  const second=await run(input)
  Date.now=()=>now()+610000
  await assert.rejects(run({op:'retryPurchase',ticket:second.ticket}),/已过期/)
 }finally{Date.now=now}
})
