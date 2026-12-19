import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {apply,lookup,sheet,quotes} from '../index.js'
import {plan,search,keyOf,paperQuery,papers,csv,trace,unitCost,restricted} from '../src/core.js'
const data = JSON.parse(readFileSync('src/catalog.json'))
const evidence = JSON.parse(readFileSync('src/evidence.json'))
test('catalog identity and sources',()=>{
  assert.equal(new Set(data.map(keyOf)).size,data.length)
  const packs=data.flatMap(p=>p.packs)
  assert.equal(packs.length,47)
  assert.equal(packs.filter(p=>p.price!=null).length,44)
  for(const p of data) {
    assert.match(p.url,/^https:\/\//)
    assert.match(p.checked,/^\d{4}-\d\d-\d\d$/)
    assert.ok(p.name && p.brand && p.sku && p.packs.length && p.applications.length)
    for(const b of p.packs){
      assert.ok(b.size && b.region)
      assert.equal(b.currency,({CN:'CNY',US:'USD',JP:'JPY'})[b.region])
      assert.ok(b.price===null||Number.isFinite(b.price)&&b.price>0)
    }
  }
})
test('exact SKU takes priority over a longer variant and cannot leak other product evidence',()=>{
  assert.deepEqual(search(data,'p0012').map(x=>x.sku),['P0012'])
  assert.equal(search(data,'P0012S')[0].packs[0].price,172)
  assert.notEqual(trace(search(data,'P0012S')[0],evidence)[0].url,trace(search(data,'P0012')[0],evidence)[0].url)
  assert.equal(search(data,'P0012S','抗体').length,0)
  assert.equal(search(data,'P0012','','US').length,0)
})
test('linked articles resolve to a single product',()=>{
  assert.equal(evidence.length,12)
  for(const r of evidence){
    assert.match(r.url,/^https:\/\/pmc\.ncbi\.nlm\.nih\.gov\/articles\/PMC\d+\/$/)
    assert.equal(data.filter(x=>keyOf(x)===keyOf(r)).length,1)
    assert.ok(r.locator&&r.year&&r.journal)
  }
})
test('synonyms, CAS, RRID, brand, region and method',()=>{
  for(const [q,count] of [['BCA',8],['bsa',2],['GAPDH 抗体',2],['β-Actin',2],['ACTB',2],['60004-1-Ig',1],['RRID: AB_2107436',1],['58-08-2',2],['50-78-2',2],['ATP 细胞活力',1],['fake product',0]]) assert.equal(search(data,q).length,count,q)
  assert.equal(search(data,'GAPDH','抗体','CN','IHC').length,1)
  assert.equal(search(data,'碧云天 BCA').length,3)
})
test('unit cost avoids combinations and absent prices',()=>{
  for(const [size,expected] of [['1 mL','CNY 100 / mL'],['5 g','CNY 0.02 / mg'],['1 L','CNY 0.1 / mL'],['10 μg','CNY 10000 / mg'],['500 次','CNY 0.2 / 次'],['96 支 × 10 盒',''],['1 盒（200–1000 次）','']]){
    assert.equal(unitCost({price:100,size,currency:'CNY'}),expected)
    assert.equal(unitCost({price:null,size,currency:'CNY'}),'')
  }
})
test('Europe PMC query sanitizes quotes and separates paper metrics',async()=>{
  const product=search(data,'60004-1-Ig')[0]
  assert.match(paperQuery('',product),/METHODS:"60004-1-Ig"/)
  assert.ok(paperQuery('',product).includes('AB_2107436'))
  assert.equal(paperQuery('a" OR "b'),'"a  OR  b"')
  let doc=await papers('GAPDH',null,null,async(url,options)=>{
    assert.equal(new URL(url).hostname,'www.ebi.ac.uk')
    assert.equal(options.credentials,'omit')
    const item={title:'A <b>study</b>',id:'019',source:'MED',doi:'test',citedByCount:999}
    return {ok:true,json:async()=>({hitCount:25,resultList:{result:[item,item]}})}
  })
  assert.equal(doc.hitCount,25)
  assert.equal(doc.results.length,1)
  assert.equal(doc.results[0].title,'A study')
  assert.equal(doc.results[0].citedByCount,undefined)
  await assert.rejects(()=>papers('a',null,null,async()=>({ok:false,status:503})),/503/)
  await assert.rejects(()=>papers('a',null,null,async()=>({ok:true,json:async()=>({})})))
})
test('three design guides have citations and linked material suggestions',()=>{
  for(const q of ['BCA 蛋白定量','WB 表达比较','ATP 细胞活力']){
    const g=plan(q)
    assert.ok(g.url.startsWith('https://') && g.items.length>2)
    assert.ok(g.items.some(i=>search(data,i.name).length))
  }
  assert.equal(plan('没有匹配的目标'),null)
})
test('restrict high risk intents before calling external services',async()=>{
  assert.equal(restricted('病毒相关实验'),true)
  assert.equal(plan('病原体 ATP'),null)
  assert.equal(search(data,'病原体 BCA').length,0)
  assert.equal(JSON.parse(await lookup({query:'病原体',literature:true})).products,undefined)
  await assert.rejects(()=>sheet({title:'病原体',items:[{name:'x',role:'y'}]}))
})
test('tool registration, discovery, contents, and validation',async()=>{
  let provider
  const tools=[]
  apply({tools:{register:t=>tools.push(t)},skills:{registerProvider:fn=>provider=fn({})}})
  const [item]=(await provider.list()).candidates
  assert.equal(item.name,'reagentlens')
  assert.match((await provider.get(item)).content,/reagent_list/)
  assert.equal(tools.length,3)
  const out=await tools[0].execute({query:'P0012'})
  assert.equal(JSON.parse(tools[0].output.render(null,out)[0].text).matched,1)
  await assert.rejects(()=>lookup({query:''}))
  await assert.rejects(()=>lookup({query:'a'}, {signal:AbortSignal.abort()}))
  await assert.rejects(()=>sheet({title:'x',items:[]}))
  const material={name:'BCA',role:'定量'}
  assert.equal(JSON.parse(await sheet({title:'x',items:[material,material]})).items.length,1)
})
test('CSV blocks spreadsheet formulas and quotes embedded delimiters',()=>{
  assert.equal(csv([['+cmd','a"b,c',' =1+1']]),'\ufeff"\'+cmd","a""b,c","\' =1+1"')
})

test('model quotes require provenance, currency and a positive price or inquiry',async()=>{
  const o={name:'test',brand:'example',sku:'TEST',size:'one',region:'CN',currency:'CNY',date:'2026-01-01',source:'https://example.org/product',note:'offline test'}
  assert.equal(JSON.parse(await quotes({offers:[o]})).offers[0].price,null)
  assert.equal(JSON.parse(await quotes({offers:[{...o,price:124}]})).offers[0].price,124)
  for (const change of [{price:-2},{currency:'',price:1},{date:'2026-02-31'},{source:'file:///etc'},{source:'https://www.citeab.com/doc'},{source:'javascript:alert(1)'},{source:'https://localhost/example'}]) await assert.rejects(()=>quotes({offers:[{...o,...change}]}))
})
test('paired search supports an arbitrary public brand and SKU without fake catalog coverage',async()=>{
  const f=globalThis.fetch
  try{
    globalThis.fetch=async url=>{
      const query=new URL(url).searchParams.get('query')
      assert.equal(query,'(METHODS:"DEMO123" AND (METHODS:"Example"))')
      return {ok:true,json:async()=>({hitCount:0,resultList:{result:[]}})}
    }
    const out=JSON.parse(await lookup({query:'DEMO123',manufacturer:'Example',literature:true}))
    assert.equal(out.matched,0)
    assert.equal(out.literature.hitCount,0)
  } finally {globalThis.fetch=f}
})
