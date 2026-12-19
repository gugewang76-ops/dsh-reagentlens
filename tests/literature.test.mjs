import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {lookup,locateProduct} from '../index.js'
import {materialQuery,paperQuery,papers,search} from '../src/core.js'
const catalog=JSON.parse(readFileSync('src/catalog.json'))
const empty={hitCount:0,resultList:{result:[]}}
const useFetch=async(handler,fn)=>{
  const old=globalThis.fetch
  try{globalThis.fetch=handler;return await fn()}finally{globalThis.fetch=old}
}
test('desktop raw labels still land on the intended materials',()=>{
  for(const [label,n] of [['Bradford/考马斯亮蓝蛋白定量试剂盒',2],['BCA蛋白定量试剂盒',8],['BSA蛋白标准品(如盒内不含或需独立曲线)',2],['96孔透明平底微孔板(酶标仪用)',1]]){
    assert.equal(search(catalog,materialQuery(label)).length,n,label)
  }
  assert.equal(materialQuery('P0012S (5 mg/mL)'), 'P0012S (5 mg/mL)')
  assert.equal(search(catalog,'Micro BCA').length,3)
})
test('long, Chinese and mixed terms use keyword groups, not one implausible phrase',()=>{
  const query=paperQuery('bicinchoninic acid protein assay milk Bradford lactose interference')
  assert.match(query,/"BCA" OR "bicinchoninic acid"/)
  for(const word of ['Bradford','protein','milk','lactose','interference'])assert.ok(query.includes('AND "'+word+'"'))
  assert.equal(paperQuery('Micro BCA 蛋白定量试剂盒'),'("Micro BCA" OR "micro bicinchoninic acid") AND "protein"')
  assert.equal(paperQuery('BCA 乳糖 干扰 牛奶'), '("BCA" OR "bicinchoninic acid") AND "milk" AND "lactose" AND "interference"')
  assert.equal(paperQuery('P0012S'),'"P0012S"')
})
test('a single hit in a limited catalog never narrows a general literature search',async()=>{
  const fetcher=async()=>Response.json(empty)
  const data=JSON.parse(await useFetch(fetcher,()=>lookup({query:'Ibuprofen',literature:true})))
  assert.equal(data.matched,1)
  assert.equal(data.literature.mode,'keywords')
  assert.equal(data.literature.query,'"Ibuprofen"')
  const article=JSON.parse(await useFetch(fetcher,()=>lookup({query:'P0012S',literature:true})))
  assert.equal(article.literature.mode,'manufacturer+sku')
})
test('one transient outage retries, 429 and cancellation stop immediately',async()=>{
  let n=0
  const good=await papers('Bradford',null,null,async()=>++n===1?{ok:false,status:503}:Response.json(empty))
  assert.equal(n,2)
  assert.equal(good.hitCount,0)
  n=0
  const fail=JSON.parse(await useFetch(async()=>{n++;return {ok:false,status:429}},()=>lookup({query:'GAPDH',literature:true})))
  assert.equal(n,1)
  assert.match(fail.literatureError,/限流/)
  assert.match(fail.literatureLink,/^https:\/\/europepmc\.org\/search\?query=/)
  const controller=new AbortController()
  await assert.rejects(papers('GAPDH',null,controller.signal,async()=>{n++;controller.abort();throw Error()}),{name:'AbortError'})
  assert.equal(n,2)
})
const pmcid='PMC2345', brand='Beyotime', sku='P0012'
const record=(text,section_type='METHODS')=>({id:pmcid,passages:[{infons:{section_type,type:'paragraph'},offset:123,text}]})
test('BioC location validates the article, full SKU, brand, proximity and section, without returning article text',()=>{
  const locate=(text,section,id=pmcid)=>locateProduct(record(text,section),id,{brand,sku})
  for(const t of ['P0012S Beyotime','Beyotime P0012-1','Unrelated P0012','P0012 xxxBeyotime','P0012 '+'x'.repeat(150)+' Beyotime'])assert.equal(locate(t),null)
  const txt='Example material (Beyotime, #P0012)'
  assert.equal(locate(txt,'REF'),null)
  assert.equal(locate(txt,'METHODS','PMC98777'),null)
  const hit=locate(txt)
  assert.equal(hit.passageOffset,123)
  assert.equal(hit.brandTerm,brand)
  assert.ok(!JSON.stringify(hit).includes('Example material'))
  assert.equal(locateProduct(record('Thermo Fisher Scientific, catalog number: 23235'),pmcid,{brand:'Thermo Scientific',sku:'23235'}).section,'方法')
  assert.equal(locateProduct(record('Beyotime P00x2'),pmcid,{brand,sku:'P00.2'}),null)
})
test('open text is bounded, skips non-OA and malformed IDs, and sends only public PMC IDs',async()=>{
  const requests=[]
  const article=(id,isOpenAccess='Y')=>({id,source:'MED',pmcid:id,isOpenAccess,title:'Test paper'})
  const response={hitCount:5,resultList:{result:[article('PMC9999','N'),article('../123'),article(pmcid),article('PMC3333'),article('PMC4444')]}}
  const fetcher=async(url,opt)=>{
    requests.push(url)
    assert.equal(opt.credentials,'omit')
    assert.equal(opt.redirect,'error')
    if(requests.length===1)return Response.json(response)
    if(requests.length===2)return Response.json([{documents:[record('Beyotime P0012')]}])
    return new Response('[Error] : No result',{headers:{'content-type':'text/html'}})
  }
  const result=JSON.parse(await useFetch(fetcher,()=>lookup({query:sku,manufacturer:brand,literature:true})))
  assert.equal(requests.length,3)
  assert.equal(requests[1],'https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/BioC_json/PMC2345/unicode')
  assert.equal(result.literature.openTextCheck.readable,1)
  assert.equal(result.literature.openTextCheck.nearby,1)
  assert.equal(result.literature.results[2].productLead.sku,sku)
  assert.equal(result.literature.results[3].productLead,undefined)
})

test('alternate manufacturer names identify the same reviewed item without merging brands',async()=>{
  for (const [query,manufacturer,count] of [['23225','Thermo Fisher Scientific',1],['P0012','碧云天',1],['60004-1-Ig','三鹰',1],['P0012','Thermo Fisher',0],['23235','Thermo Fisher Scientific',1]]) {
    assert.equal(JSON.parse(await lookup({query,manufacturer})).matched,count)
  }
})
