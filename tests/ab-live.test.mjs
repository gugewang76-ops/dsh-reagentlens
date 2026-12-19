import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {openWarehouse} from '../server/storage.mjs'
import {createArchive} from '../src/archive.js'
import {createAntibodies,compactAntibodies} from '../src/ab-service.js'
import {catalogPage,createCatalog,lookupPlan,mapIdentity,historyCard} from '../src/ab-sources.js'
import {brandName,splitGroups} from '../src/warehouse-data.js'
import {normalizeProfile,mergeProfiles,withinPayload,profileKey,citedCount} from '../src/antibodies.js'
import {priceRows,vendorPage,vendorImage,offerFor,withQuotes,makeOffer} from '../src/ab-evidence.js'
import {ptgCandidates,ptgPrices,parsePtg,affinityCandidates,parseAffinity,abcCandidates,parseAbc,cstCandidates,parseCst,matchesTarget,primaryName} from '../src/ab-parsers.js'

const gene='SOX2', sku='11064-1-AP',brand='Proteintech', name='SOX2 Polyclonal antibody'
const date=new Date(Date.now()-38000).toISOString(),now=new Date().toISOString()
const page='https://www.ptgcn.com/products/SOX2-Antibody-11064-1-AP.htm'
const info={brand,gene,sku,page,name,date}
const img='https://www.ptgcn.com/products/pictures/SOX2-11064-1-AP-WB-1.jpg'
const products=(...list)=>({code:200,data:{resultDtos:list.map(r=>({parentCat:sku,groupName:name,productType:'Polyclonal Antibody',permalink:new URL(page).pathname,...r}))}})
const book=(...list)=>({code:200,data:{catalogNo:sku,currency:'CNY',priceBookDtos:list.map(r=>({sku:sku+'-50ul',size:'50ul',displaySize:'50 μL',amount:1350,inquiry:false,delivery:'现货',...r}))}})
const row=(...texts)=>'<tr>'+texts.map(t=>'<td>'+t+'</td>').join('')+'</tr>'
const html='<h1>'+name+'</h1> Cat No. '+sku+' <span>引用文献 (440)</span><table>'+row('经测试反应性','Human, Mouse')+row('经测试应用','WB, ICC')+
  row('宿主/亚型','Rabbit / IgG')+'<tbody id="publications-ajax">'+row('<h4>Verification with the exact catalog number</h4><strong>Journal</strong>','WB','<a href="https://pubmed.ncbi.nlm.nih.gov/12345678/">Read</a>')+
  '</tbody><tbody>'+row('Background article','IHC','<a href="https://pubmed.ncbi.nlm.nih.gov/22345678/">Other paper</a>')+'</tbody></table>'+
  '<img data-src="'+img+'"><img src="'+img+'"><img src="'+img.replace(sku,'11111-1-AP')+'">'
const sample=()=>parsePtg(html,info,book({}),date)
const json=value=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}})
const documentResponse=body=>new Response(body,{headers:{'content-type':'text/html;charset=utf-8'}})

test('ambiguous synonyms, neighboring symbols, clone and exact SKU use different routes',()=>{
  const item=sample()
  assert.equal(lookupPlan('anti-Sox2 antibody').gene,'SOX2')
  assert.equal(lookupPlan('P48431').gene,'')
  assert.equal(lookupPlan('Proteintech '+sku,[item]).only[0].sku,sku)
  assert.equal(lookupPlan(sku),null)
  assert.equal(lookupPlan('AB_123456'),null)
  assert.equal(lookupPlan('SLC25A20').gene,'SLC25A20')
  assert.equal(brandName('三鹰生物(Proteintech)'),brand)
  assert.equal(brandName('三鹰生物(Proteintech)测试'), '三鹰生物(Proteintech)测试')
  const human=(gene,acc)=>({primaryAccession:acc,organism:{taxonId:9606},genes:[{geneName:{value:gene},synonyms:[{value:'TESTFIELD'}]}]})
  const records={results:[human(gene,'P48431'),human('SOX21','Q9Y651')]}
  assert.equal(mapIdentity(records,'P48431').gene,gene)
  assert.equal(mapIdentity(records,'sox2').gene,gene)
  assert.equal(mapIdentity(records,'TESTFIELD'),undefined)
  assert.equal(mapIdentity({results:[{...records.results[0],organism:{taxonId:10090}}]},'SOX2'),undefined)
  assert(matchesTarget('Anti-SOX-2 antibody',{gene}))
  assert(!matchesTarget('SOX21 primary antibody',{gene}))
  assert(!matchesTarget('aSOX2 primary antibody',{gene}))
  assert(!primaryName('SOX2 antibody kit'))
  assert(!primaryName('SOX2 抗体对'))
})

test('only primary product entries and matching SKUs can supply images and PMID links',()=>{
  const items=ptgCandidates(products({},{},{isSellable:false},{groupName:'SOX21 antibody'},{productType:'recombinant protein'},{permalink:'/products/other-99999-1-AA.htm'}),{gene})
  assert.equal(items.length,1)
  assert.equal(items[0].page,page)
  const card=sample()
  assert.equal(card.host,'Rabbit')
  assert.equal(card.images.length,1)
  assert.equal(card.images[0].url,img)
  assert(card.images[0].vendor)
  assert.equal(card.store.reported,440)
  assert.equal(citedCount(card),1)
  assert.deepEqual(card.papers.map(p=>[p.kind,p.pmid]),[['vendor','12345678']])
  assert.equal(parsePtg(html.replace(sku,'21000-1-AP'),info),undefined)
  assert.equal(parsePtg(html.replace('SOX2','SOX21'),info),undefined)
  assert.equal(parsePtg(html.replace('Cat No.','已下架 Cat No.'),info),undefined)
  assert.equal(vendorPage(page.replace(brand,'x'),brand,'10001-2-AP'),'')
  assert.equal(vendorPage(page+'?ref=home',brand,sku),'')
  assert.equal(vendorImage(img.replace('www.ptgcn.com','www.ptgcn.com.invalid'),brand,sku),'')
  assert.equal(vendorImage(img.replace(/-WB-/,'0-WB-'),brand,sku),'')
  assert.equal(vendorImage(img+'?abc=1',brand,sku),'')
  const stranger=normalizeProfile({...card,store:{...card.store,page:'https://example.org/whatever'}})
  assert.equal(stranger.images.length,0)
  assert.equal(stranger.papers.length,0)
  assert.equal(stranger.store,undefined)
})

test('quotes reject wrong packs, inquiry hints, currencies and cross-product prices',()=>{
  const rows=ptgPrices(book({},{sku:sku+'-100ul'},{displaySize:'100μL'},{currency:'USD'},{amount:0},{amount:-1},{inquiry:true}),info)
  assert.equal(rows.length,1)
  assert.deepEqual([rows[0].size,rows[0].price,rows[0].stock],['50 μL',1350,'现货'])
  for(const change of [{currency:'USD'},{catalogNo:'x'},{status:'discontinued'}]){
    const value=book({})
    Object.assign(value.data,change)
    assert.deepEqual(ptgPrices(value,info),[])
  }
  const row=rows[0]
  for(const change of [{market:'US'},{brand:'Other'},{size:'50 μL + gift'},{currency:'EUR'},{company:'Someone'},{url:'https://example.org/'}])assert.equal(offerFor({...row,...change},brand,sku,page),undefined)
  const fresh=makeOffer({...info,date:now},'50ul',1100,undefined,'7天')
  const updated=withQuotes(sample(),[fresh],now,sample())
  assert.equal(priceRows(updated)[0].lastPrice,1350)
  assert.equal(priceRows(updated)[0].lead,'7天')
  const stale=withQuotes(updated,[],now,updated,true)
  assert.equal(stale.store.status,'historical')
  assert.equal(stale.store.offers[0].price,1100)
  assert.equal(priceRows(stale).length,0)
  const other={...fresh,company:'A company',url:'https://www.lifesbiology.com/productview.php?id=1',provider:'life',price:980}
  const mixes=splitGroups([fresh,other,{...other,size:'100ul',price:1}])
  assert.equal(mixes.length,2)
  assert.equal(mixes.find(g=>g.rows.length===2).comparison.spread,120)
})

test('Affinity keeps explicit gallery applications and product citations separate from background',()=>{
  const product='/goods-4447-AF5140-SOX2_Antibody.html'
  const results=affinityCandidates('<a href="'+product+'"><b>SOX2 Antibody</b></a><a href="'+product+'"><b>SOX21 Antibody</b></a>',{gene})
  assert.equal(results.length,1)
  const description='<h1>SOX2 Antibody - #AF5140</h1>'+row('货号：','AF5140')+row('描述：','Rabbit polyclonal antibody')+
   '<li data-app="2">WB</li><div class="sli-a-img item" data-app="2"> <img data-original="//img.affbiotech.cn/images/202307/AF5140_WB.jpg"></div>'+
   '<div class="sli-a-img item" data-app="5"> <img data-original="//img.affbiotech.cn/images/202307/AF5140_other.jpg"></div>'+
   '<span>文献引用 (14)</span><div id="acc_citation"><div class="cite-content"><b>Journal publication on SOX2</b><em>Example, 2024</em><a href="https://pubmed.ncbi.nlm.nih.gov/12345678/">PubMed: 12345678</a></div></div>'+
   '<div id="acc_other"><div class="cite-content"><b>Related work, unrelated to this product</b><a href="https://pubmed.ncbi.nlm.nih.gov/12345679/">PubMed: 12345679</a></div></div>'+
   [row('50ul','RMB ¥1100','现货'),row('100ul','RMB ¥100','会员专享'),row('200ul','USD ¥2600','现货')].join('').replaceAll('<tr>','<tr class="price-tr">')
  const c=parseAffinity(description,results[0])
  assert.equal(c.images.length,1)
  assert.equal(c.papers.length,1)
  assert.equal(c.papers[0].pmid,'12345678')
  assert.equal(c.store.reported,14)
  assert.deepEqual(priceRows(c).map(r=>r.price),[1100])
  assert.equal(parseAffinity(description.replace('货号：','无货号'),results[0]),undefined)
})

test('ABclonal validates structured product identifiers, CNY availability, heading and target',()=>{
  const spec=[{Catalog:1,LinkUrl:2,ProductName:3,Target:4},'A29008','/catalog-antibodies/sox2/A29008','SOX2 Rabbit mAb',gene]
  const list=abcCandidates('<script type="application/json" id="__NUXT_DATA__">'+JSON.stringify(spec)+'</script>',{gene})
  assert.equal(list.length,1)
  const [p]=list
  const offer={'@type':'Offer',sku:p.sku,url:p.page,priceCurrency:'CNY',name:'50 μL',price:1250,availability:'https://schema.org/InStock'}
  const obj={'@type':'Product',name:p.name,url:p.page,sku:p.sku,brand:{name:'ABclonal'},category:'抗体',
    additionalProperty:[{name:'靶点',value:gene}],image:['https://abclonal.oss-cn-hangzhou.aliyuncs.com/A29008_WB_1.jpg','https://abclonal.oss-cn-hangzhou.aliyuncs.com/A29009_WB_2.jpg'],
    offers:{offers:[offer,{...offer,priceCurrency:'USD'},{...offer,url:page},{...offer,availability:'https://schema.org/Discontinued'}]}}
  const render=(obj,n=p.sku)=>'<h1>'+p.name+' ('+n+')</h1><script type="application/ld+json">'+JSON.stringify(obj)+'</script>'
  const a=parseAbc(render(obj),p)
  assert.equal(a.images.length,1)
  assert.deepEqual(priceRows(a).map(x=>[x.price,x.stock]),[[1250,'有货']])
  assert.equal(parseAbc(render({...obj,sku:'A29009'}),p),undefined)
  assert.equal(parseAbc(render({...obj,additionalProperty:[{name:'靶点',value:'SOX21'}]}),p),undefined)
  assert.equal(parseAbc(render(obj,'A29009'),p),undefined)
  assert.equal(abcCandidates('<script>window.trick();</script>',{gene}).length,0)
})

test('CST title and SKU are required and the background bibliography is never counted',()=>{
  const path='https://www.cellsignal.cn/products/primary-antibodies/sox2-antibody/2748'
  const entries=cstCandidates([path,path.replace('/sox2-','/sox21-'),path.replace('primary-antibodies','secondary-antibodies')].map(v=>'<loc>'+v+'</loc>').join(''),{gene})
  assert.equal(entries.length,1)
  const label='<h1>Sox2 Antibody #2748</h1><a href="https://pubmed.ncbi.nlm.nih.gov/123456/">Background reference</a>'
  const item=parseCst(label,entries[0])
  assert.equal(item.sku,'2748')
  assert.equal(citedCount(item),0)
  assert.equal(parseCst(label.replace('2748','3579'),entries[0]),undefined)
})

test('public retrieval has bounded bodies, no cookies, no cross-origin redirection and aborts cleanly',async()=>{
  const ac=new AbortController()
  let calls=0
  const request=async(url,options)=>{
    calls++
    assert.equal(options.credentials,'omit')
    assert.equal(options.redirect,'error')
    assert.equal(options.referrerPolicy,'no-referrer')
    return documentResponse('content')
  }
  assert.equal(await catalogPage(page,request,ac.signal),'content')
  await assert.rejects(catalogPage(page,request,ac.signal,{max:2}))
  await assert.rejects(catalogPage(page,request,ac.signal,{json:true}))
  for(const link of ['http://www.ptgcn.com','https://www.ptgcn.com.invalid/','https://user@www.ptgcn.com/','https://www.ptgcn.com:9898/'])await assert.rejects(catalogPage(link,request,ac.signal))
  await assert.rejects(catalogPage(page,request,ac.signal,{body:{}}))
  await assert.rejects(catalogPage('https://www.atlasantibodies.com/products/HPA000001',async()=>Response.redirect('https://example.org/elsewhere'),ac.signal))
  await assert.rejects(catalogPage(page,async()=>documentResponse('请完成安全验证'),ac.signal))
  ac.abort()
  await assert.rejects(catalogPage(page,request,ac.signal))
  assert.equal(calls,3)
})

test('conflicting RRIDs, repeated papers and payload limits do not corrupt the card',()=>{
  const item=sample(),first={...item,rrid:'AB_123456'},second={...sample(),rrid:'AB_123457'}
  const [merged]=mergeProfiles([first,first])
  assert.equal(citedCount(merged),1)
  assert.equal(merged.images.length,1)
  const [conflict]=mergeProfiles([first,second])
  assert.match(conflict.note,/不一致/)
  assert.equal(withinPayload([item],100).length,0)
  assert.equal(withinPayload(Array(60).fill(item)).length,44)
})

function fixture(t){
  const w=openWarehouse(':memory:')
  t.after(()=>w.close())
  const archive=createArchive({dir:mkdtempSync(join(tmpdir(),'test-warehouse-')),transport:{call:async(action,payload)=>w.dispatch(action,payload)}})
  const totals=()=>w.dispatch('recent').totals
  return {archive,w,totals}
}
const noPapers=async()=>JSON.stringify({literatureError:'已跳过外部索引'})
const use=(archive,catalog)=>createAntibodies({archive,cards:[],catalog,atlas:async()=>[],lookup:noPapers})

test('SQLite commits validated cards, evidence and current quotes together, never renews an old price on failure',async t=>{
  const {archive,w,totals}=fixture(t)
  const first=sample()
  const receipt=await archive.save({query:gene,mode:'antibody',cards:[first]})
  assert.equal(receipt.state,'saved')
  assert.equal(receipt.priced,1)
  const found=await archive.profiles(gene)
  assert.equal(found.cards.length,1)
  assert.equal(found.cards[0].images[0].url,img)
  assert.equal(found.cards[0].papers[0].pmid,'12345678')
  assert.equal((await archive.profiles(brand+' '+sku)).cards.length,1)
  const old=historyCard(first)
  const saved=await archive.save({query:gene,mode:'antibody',cards:[old],failed:true})
  assert.equal(saved.priced,0)
  assert.equal(totals().observations,1)
  const offer=makeOffer({...info,date:now},'50 μL',1280,'现货')
  const refreshed=withQuotes(first,[offer],now,old)
  const next=await archive.save({query:gene,mode:'antibody',cards:[refreshed]})
  assert.equal(next.priced,1)
  assert.equal(totals().runs,3)
  assert.equal(totals().antibodies,1)
  assert.equal(totals().observations,2)
  const rows=w.dispatch('lookup',{query:brand+' '+sku}).rows
  assert.equal(rows.length,1)
  assert.equal(rows[0].price,1280)
  assert.equal(rows[0].history.length,2)
  assert.equal((await archive.profiles(sku)).cards[0].store.offers[0].lastPrice,1350)
})

test('progress is per-query, resumable, read-only, and gone after commit',async t=>{
  const {archive,totals}=fixture(t)
  const wait=Promise.withResolvers(),ready=Promise.withResolvers()
  const catalog={resolve:async p=>p,search:async({progress})=>{
    progress([sample(),{...sample(),gene:'SOX21'}])
    ready.resolve()
    await wait.promise
    return {cards:[sample()],sources:[],requests:2}
  }}
  const engine=use(archive,catalog)
  const run='1234567890-1234567890'
  const ask={query:gene,op:'antibodyProgress',run}
  const task=engine({...ask,op:'antibodies'})
  await ready.promise
  assert.equal(totals().runs,0)
  const part=await engine(ask)
  assert.equal(part.source,'partial')
  assert.equal(part.cards.length,1)
  for(const arg of [{run:'bad'},{run:'1234567890-1234567891'},{query:'SOX21'},{after:part.revision}])assert.equal((await engine({...ask,...arg})).update,false)
  wait.resolve()
  const result=await task
  assert.equal(result.receipt.state,'saved')
  assert.equal((await engine(ask)).update,false)
  assert.equal(totals().runs,1)
  assert.deepEqual(result.summary,{priced:1,brands:1,figures:1,links:1})
  assert.equal(compactAntibodies(result).results[0].cny[0][1],1350)
  assert.equal((await engine({query:gene,op:'antibodyHistory'})).cards[0].store.status,'historical')
  assert.equal(totals().runs,1)
})

test('an aborted job removes previews without saving a partial run',async t=>{
  const {archive,totals}=fixture(t)
  const ac=new AbortController()
  const engine=use(archive,{resolve:async p=>p,search:async({progress})=>{
    progress([sample()])
    ac.abort()
    return {cards:[sample()],sources:[]}
  }})
  const run='aborted-1234567890'
  await assert.rejects(engine({query:gene,op:'antibodies',run},ac.signal))
  assert.equal(totals().runs,0)
  assert.equal((await engine({query:gene,op:'antibodyProgress',run})).update,false)
})

test('offline load more preserves the first batch without falsely reporting a saved upload',async()=>{
  const disabled={profiles:async()=>({state:'disabled',cards:[]}),save:async()=>({state:'disabled'})}
  const original=sample()
  const other=normalizeProfile({...original,brand:'Other manufacturer',sku:'SOX2-001',store:undefined,source:'https://example.org/verified'})
  const engine=use(disabled,{resolve:async p=>p,search:async({expand,previous})=>{
    if(expand)assert.equal(previous.length,1)
    return {cards:[expand?other:original],sources:[{id:'ptg',found:1,remaining:expand?0:2,available:expand?1:3}]}
  }})
  const a=await engine({query:gene,op:'antibodies'})
  assert(a.loadMore)
  const b=await engine({query:gene,op:'antibodies',expand:true})
  assert.equal(b.receipt.state,'disabled')
  assert.equal(b.cards.length,2)
  assert.equal(b.newCount,1)
  assert.equal(b.loadMore,false)
  assert.equal(b.cards.find(c=>c.sku===sku).store.status,'historical')
})

test('warm catalog reuses vendor identity and image, still fetches the current price book',async()=>{
  const calls=[]
  let price=1400
  const catalog=createCatalog({request:async(url,opts)=>{
    calls.push(url)
    if(url==='https://www.ptgcn.com/api/search'){
      assert.equal(opts.method,'POST')
      assert.equal(JSON.parse(opts.body).keyWord,gene)
      return json(products({}))
    }
    if(url===page)return documentResponse(html)
    if(url.includes('pricebook?'))return json(book({amount:price}))
    throw Error('test source unavailable')
  }})
  const plan=lookupPlan(gene)
  const signal=AbortSignal.timeout(1500)
  const first=await catalog.search({plan,signal})
  assert.equal(first.cards.length,1)
  assert(first.sources.some(r=>r.failed))
  assert.equal(priceRows(first.cards[0])[0].price,1400)
  const primary=first.cards[0]
  price=1375
  calls.length=0
  const latest=await catalog.search({plan,signal,previous:[historyCard(primary)]})
  assert.equal(latest.cards[0].images[0].url,img)
  assert.equal(priceRows(latest.cards[0])[0].price,1375)
  assert.equal(calls.filter(u=>u.includes('www.ptgcn.com')).length,1)
  assert(calls.some(u=>u.includes('pricebook?')))
  const same=await catalog.search({plan:lookupPlan(brand+' '+sku,[primary]),signal,previous:[historyCard(primary)]})
  assert.equal(profileKey(same.cards[0]),profileKey(primary))
  assert(!same.sources.some(r=>r.id==='affinity'))
})

test('CST gallery is joined by canonical product ID and cannot imply an assay',()=>{
  const page='https://www.cellsignal.cn/products/primary-antibodies/sox2-antibody/2748'
  const [p]=cstCandidates('<loc>'+page+'</loc>',{gene})
  const url='https://media.cellsignal.com/cdn-cgi/imagedelivery/JWox9JU8xLM9DWO4l_Iqsw/3c0167c4-232c-4227-445e-eb1696ffb200/public'
  const product={'@type':'Product',name:'Sox2 Antibody',category:'Primary Antibodies',productID:'2748',image:[url,url.replace('media.cellsignal.com','example.org')],additionalProperty:[{'@type':'PropertyValue',name:'APPLICATIONS',value:'W,IHC'}]}
  const html='<link rel="canonical" href="'+page+'"><meta property="og:image" content="'+url+'"><h1>Sox2 Antibody #2748</h1><script type="application/ld+json">'+JSON.stringify(product)+'</script>'
  const card=parseCst(html,p)
  assert.deepEqual(card.apps,['WB','IHC'])
  assert.equal(card.images.length,1)
  assert.equal(card.images[0].app,'')
  assert.equal(parseCst(html.replace('"2748"','"2749"'),p).images.length,0)
  assert.equal(parseCst(html.replace(page,page+'9'),p).images.length,0)
  assert.equal(parseCst(html.replace(url,url+'9'),p).images.length,0)
  assert.equal(primaryName('SOX2 Antibody Duet'),false)
})
test('unseen catalog number resolves from the confirmed page, without guessing a target from the search title',async()=>{
  const request=async url=>{
    if(url==='https://www.ptgcn.com/api/search')return json(products({}))
    if(url===page)return documentResponse(html+row('基因名称',gene))
    if(url.includes('pricebook?'))return json(book({}))
    throw Error('unavailable')
  }
  const catalog=createCatalog({request}),signal=AbortSignal.timeout(1200)
  const plan=await catalog.identify(sku,signal)
  assert.equal(plan.gene,gene)
  assert.equal(plan.only[0].images.length,1)
  assert.equal(plan.resolved.store.offers[0].price,1350)
  assert.equal(await catalog.identify('CST '+sku,signal),undefined)
  const mismatch=createCatalog({request:async u=>u===page?documentResponse(html+row('基因名称','SOX21')):request(u)})
  assert.equal(await mismatch.identify(sku,signal),undefined)
  const probe=await catalogPage('https://www.affbiotech.com/search?q=AF5140',async()=>Response.redirect('https://www.affbiotech.com/goods-4447-AF5140-SOX2_Antibody.html'),signal)
  assert.equal(probe.single.sku,'AF5140')
  await assert.rejects(catalogPage('https://www.affbiotech.com/search?q=AF5140',async()=>Response.redirect('https://elsewhere.example/goods-4447-AF5140-SOX2_Antibody.html'),signal))
})
test('China procurement reopens only the exact previously verified manufacturer SKU and does not repeat marketplace searches',async t=>{
  const {archive}=fixture(t)
  await archive.save({query:gene,mode:'antibody',cards:[sample()]})
  const calls=[]
  const catalog=createCatalog({request:async u=>{
    calls.push(u)
    if(u.includes('pricebook?'))return json(book({amount:1190}))
    throw Error('unexpected URL')
  }})
  const {createExplorer}=await import('../src/warehouse.js')
  const explore=createExplorer({archive,refreshOffers:catalog.refreshOffers,pages:()=>({async search(){return {ok:true,rows:[],links:[]}},clear(){},count:0})})
  const r=await explore({query:brand+' '+sku,extended:false})
  assert.equal(r.rows[0].price,1190)
  assert.equal(r.receipt.state,'saved')
  assert.equal(r.web.calls,0)
  assert.equal(calls.length,1)
  assert.match(calls[0],/pricebook/)
})
test('common Chinese names and prefixes map before online target discovery',()=>{
  assert.equal(lookupPlan('波形蛋白').gene,'VIM')
  assert.equal(lookupPlan('抗人SOX2抗体').gene,'SOX2')
  assert.equal(lookupPlan('白细胞介素-6').gene,'IL6')
  assert.equal(lookupPlan('靶点: CDH2').gene,'CDH2')
})

test('DSH model tool preserves brand qualification for a SKU and filters target summaries without repeating calls',async()=>{
  const {toolFacade}=await import('../src/procure.js')
  const calls=[]
  const data={query:gene,source:'vendors',receipt:{state:'saved'},cards:[sample(),{...sample(),brand:'Other',sku:'XX001'}]}
  const tool=toolFacade([],{}, {antibodies:async r=>{calls.push(r);return data}})
  const summary=JSON.parse(await tool({query:gene,antibody:true,manufacturer:'三鹰生物'}))
  assert.equal(summary.matched,1)
  assert.equal(summary.results[0].brand,brand)
  assert.equal(calls[0].query,gene)
  await tool({query:'AF5140',manufacturer:'Affinity',antibody:true})
  assert.equal(calls[1].query,'Affinity Biosciences AF5140')
  assert.equal(calls.length,2)
  assert.equal(lookupPlan('三鹰 '+sku,[sample()]).only[0].sku,sku)
})

test('a partially fetched brand is rediscovered even on a new process, without rereading successful PTG pages',async t=>{
  const {archive}=fixture(t)
  const another='20118-1-AP',secondPage=page.replace(sku,another)
  let attempts=0,firstDetails=0,lists=0
  const request=async url=>{
    if(url==='https://www.ptgcn.com/api/search'){
      lists++
      return json(products({},{parentCat:another,permalink:new URL(secondPage).pathname}))
    }
    if(url===page){firstDetails++;return documentResponse(html)}
    if(url===secondPage){
      attempts++
      if(attempts===1)throw Error('isolated product failure')
      return documentResponse(html.replaceAll(sku,another))
    }
    if(url.includes('pricebook?'))return json(JSON.parse(JSON.stringify(book({})).replaceAll(sku,url.includes(another)?another:sku)))
    throw Error('not a test source')
  }
  const run=()=>use(archive,createCatalog({request}))({op:'antibodies',query:gene})
  const initial=await run()
  assert.equal(initial.cards.length,1)
  assert.equal(initial.cards[0].store.directory.incomplete,true)
  assert.equal((await archive.profiles(gene)).cards[0].store.directory.incomplete,true)
  const second=await run()
  assert.equal(second.cards.length,2)
  assert(second.cards.every(r=>!r.store.directory.incomplete))
  const third=await run()
  assert.equal(third.cards.length,2)
  assert.equal(lists,2)
  assert.equal(firstDetails,1)
  assert.equal(attempts,2)
})

test('supplier pagination survives a cold restart and early products are sent before slower details',async()=>{
  const another='20118-1-AP',secondPage=page.replace(sku,another)
  const opts={limits:{ptg:1},request:async url=>{
    if(url==='https://www.ptgcn.com/api/search')return json(products({},{parentCat:another,permalink:new URL(secondPage).pathname}))
    if(url===page)return documentResponse(html)
    if(url===secondPage)return documentResponse(html.replaceAll(sku,another))
    if(url.includes('pricebook?'))return json(book({}))
    throw Error('not a test source')
  }}
  const signal=AbortSignal.timeout(1500),plan=lookupPlan(gene)
  const events=[]
  const x=await createCatalog(opts).search({plan,signal,progress:items=>events.push(items.map(r=>r.sku))})
  assert.equal(events[0][0],sku)
  const cached=x.cards.map(r=>normalizeProfile(historyCard(r)))
  assert.equal(cached[0].store.directory.remaining,1)
  const y=await createCatalog(opts).search({plan,signal,previous:cached})
  assert.equal(y.sources.find(r=>r.id==='ptg').remaining,1)
  const z=await createCatalog(opts).search({plan,signal,previous:cached,expand:true})
  assert.equal(z.cards[0].sku,another)
  assert.equal(z.cards[0].store.directory.remaining,0)
})

test('a missing seller remains a dated historical reference without creating a new observation or a false spread',async t=>{
  const {archive,totals}=fixture(t)
  const original=sample()
  const direct=priceRows(original)[0]
  const alternate={...direct,price:990,company:'Example domestic seller',provider:'life',url:'https://www.lifesbiology.com/productview.php?id=1'}
  const prior=withQuotes(original,[direct,alternate],date)
  assert.equal(splitGroups(priceRows(prior))[0].comparison.count,2)
  await archive.save({query:gene,mode:'antibody',cards:[prior]})
  const actual=withQuotes(prior,[{...alternate,date:now}],now,historyCard(prior))
  assert.equal(actual.store.status,'current')
  assert.equal(actual.store.earlier.length,1)
  assert.equal(actual.store.earlier[0].price,1350)
  assert.equal(actual.store.earlier[0].date,date)
  assert.equal(splitGroups(priceRows(actual))[0].comparison.count,1)
  const saved=await archive.save({query:gene,mode:'antibody',cards:[actual]})
  assert.equal(saved.priced,1)
  assert.equal(totals().observations,3)
  const read=(await archive.profiles(gene)).cards[0]
  assert.equal(read.store.earlier[0].price,1350)
  const stamp=new Date().toISOString()
  const back=withQuotes(read,[{...direct,price:1300,date:stamp},{...alternate,date:stamp}],stamp,read)
  assert.equal(back.store.earlier,undefined)
  assert.equal(priceRows(back)[0].lastPrice,1350)
  assert.equal(splitGroups(priceRows(back))[0].comparison.spread,310)
  const malicious=normalizeProfile({...actual,store:{...actual.store,earlier:[{...direct,sku:'invalid'}]}})
  assert.equal(malicious.store.earlier,undefined)
})

test('offline gene, HGNC ID, UniProt, Ensembl, unique alias and antibody prefix share one identity',async()=>{
  const catalog=createCatalog({request:()=>{throw Error('no remote resolver expected')}})
  const signal=AbortSignal.timeout(1800)
  for(const q of ['TOMM20','Tom20','TOM-20','Q15388','HGNC:20947','ENSG00000173726','anti-TOM20 antibody','MOM19']){
    const target=await catalog.resolve(lookupPlan(q),signal)
    assert.equal(target.gene,'TOMM20',q)
    assert.equal(target.acc,'Q15388',q)
    assert.equal(target.hgnc,20947,q)
    assert(target.names.includes('TOM20'))
    assert(matchesTarget('Anti-TOM20 Monoclonal Antibody',target))
    assert(!matchesTarget('TOMM20L Antibody',target))
    assert(!matchesTarget('TOM200 antibody',target))
  }
  assert.equal((await catalog.resolve(lookupPlan('CD71'),signal)).gene,'TFRC')
  assert.equal((await catalog.resolve(lookupPlan('CD31'),signal)).gene,'PECAM1')
  assert.equal((await catalog.resolve(lookupPlan('P48431'),signal)).gene,'SOX2')
  assert.equal(catalog.localIdentity({term:'10999'}),undefined)
  assert.equal(catalog.localIdentity({term:'https://www.genenames.org/'}),undefined)
  assert.equal(catalog.localIdentity({term:'TOM20',only:[{}],gene:'SOX2'}),undefined)
})

test('overlapping symbols do not initiate supplier, literature or atlas work or save a spurious empty run',async t=>{
  const {archive,totals}=fixture(t)
  let calls=0
  const unexpected=async()=>{calls++;throw Error('must not query')}
  const engine=createAntibodies({archive,cards:[],catalog:createCatalog({request:unexpected}),atlas:unexpected,lookup:unexpected})
  const initial=totals()
  const x=await engine({op:'antibodies',query:'CD16'})
  assert.deepEqual(x.choices,['FCGR3A','FCGR3B'])
  assert.equal(x.source,'ambiguous')
  assert.equal(x.cards.length,0)
  assert.equal(x.requests,0)
  assert.deepEqual(compactAntibodies(x).choices,x.choices)
  assert.equal(calls,0)
  assert.deepEqual(totals(),initial)
})

test('unknown input still resolves from the public provider, independent of bundled HGNC coverage',async()=>{
  let calls=0
  const catalog=createCatalog({request:async url=>{
    calls++
    assert.equal(new URL(url).hostname,'rest.uniprot.org')
    return json({results:[{primaryAccession:'P48431',organism:{taxonId:9606},genes:[{geneName:{value:'SOX2'},synonyms:[{value:'DEMOALIAS987654'}]}]}]})
  }})
  const result=await catalog.resolve(lookupPlan('DEMOALIAS987654'),AbortSignal.timeout(800))
  assert.equal(calls,1)
  assert.equal(result.gene,'SOX2')
  assert.equal(result.hgnc,undefined)
})

test('the verified vendor table can veto a matching product name with a conflicting accession',()=>{
  const match={...info,acc:'P48431'}
  assert(parsePtg(html+row('UNIPROT ID','P48431'),match,book({})))
  assert.equal(parsePtg(html+row('UNIPROT ID','Q9Y651'),match,book({})),undefined)
  assert.equal(parsePtg(html.replace(gene,'SOX21')+row('UNIPROT ID','P48431'),match,book({})),undefined)
})

test('different symbol and vendor spelling share the same stored SKU, archived photos and a fresh quote',async t=>{
  const {archive,w}=fixture(t)
  const part='11802-1-AP',link=page.replace(gene,'TOM20').replace(sku,part)
  const markup=html.replaceAll(gene,'TOM20').replaceAll(sku,part)+row('基因名称','TOM20')+row('UNIPROT ID','Q15388')
  let lists=0,loops=0,prices=0,identification=0
  const request=async (url,opt)=>{
    if(url.endsWith('/api/search')){
      lists++
      assert.equal(JSON.parse(opt.body).keyWord,'TOMM20')
      return json(products({parentCat:part,permalink:new URL(link).pathname,groupName:'TOM20 Polyclonal antibody'}))
    }
    if(url===link){loops++;return documentResponse(markup)}
    if(url.includes('pricebook?')){prices++;return json(JSON.parse(JSON.stringify(book({amount:1320+prices})).replaceAll(sku,part)))}
    if(url.startsWith('https://rest.uniprot.org/'))identification++
    throw Error('not a test source')
  }
  const engine=()=>use(archive,createCatalog({request}))
  const first=await engine()({op:'antibodies',query:'TOMM20'})
  assert.equal(first.cards[0].sku,part)
  assert.equal(first.cards[0].images.length,1)
  assert.equal(first.cards[0].papers.length,1)
  assert.equal(first.hgnc,20947)
  assert.equal(first.accession,'Q15388')
  assert.equal(first.receipt.priced,1)
  assert.equal(w.dispatch('profiles',{query:'TOM20'}).cards.length,1)
  assert.equal(w.dispatch('profiles',{query:'HGNC:20947'}).cards.length,1)
  const hist=await engine()({op:'antibodyHistory',query:'Q15388'})
  assert.equal(hist.cards.length,1)
  assert.equal(priceRows(hist.cards[0]).length,0)
  const after=await engine()({op:'antibodies',query:'TOM20'})
  assert.equal(after.reused,1)
  assert.equal(after.cards.length,1)
  assert.equal(after.cards[0].gene,'TOMM20')
  assert.equal(priceRows(after.cards[0])[0].price,1322)
  assert.equal(first.cards[0].store.page,after.cards[0].store.page)
  assert.deepEqual([lists,loops,prices,identification],[1,1,2,0])
  assert.equal(w.dispatch('recent').totals.antibodies,1)
})

test('a short approved gene beginning with CAB stays distinct from partial and complete Atlas identifiers',()=>{
  const catalog=createCatalog()
  for(const gene of ['CAB39','CAB39L']){
    const route=lookupPlan(gene.toLowerCase())
    assert.equal(catalog.localIdentity(route).gene,gene)
  }
  assert.equal(lookupPlan('CAB000'),null)
  assert.equal(lookupPlan('HPA0612'),null)
  assert.equal(lookupPlan('CAB000001'),null)
})
