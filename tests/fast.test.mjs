import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {keyOf} from '../src/core.js'
import {createRunner} from '../src/fast.js'
import {designFor} from '../src/design.js'
import {pmcTerm,pmcSearch,quickSearch} from '../src/fastsearch.js'
import {synthesize,briefing,metered,limits} from '../src/model.js'
import {unpackChina} from '../src/china.js'
import {descriptors} from '../src/wire.js'
import {toolFacade} from '../src/procure.js'
const load=name=>JSON.parse(readFileSync('src/'+name+'.json'))
const products=load('catalog'),china=unpackChina(load('china')),evidence=load('evidence')
const get=code=>products.find(p=>p.sku===code)
const product={op:'products',keys:['23235','CW2011S','786-572'].map(k=>keyOf(get(k)))}
const design={op:'design',goal:'比较两种牛奶的蛋白浓度 私有课题',term:'milk Bradford BCA lactose interference'}
const signal=new AbortController().signal
const selection=()=>({provider:'test-provider',model:'test-model',reasoningEffort:'max'})
function setup(options={}){
 const calls={model:0,lookup:[],price:0,prepares:0}
 const host={agentDefaultModel:{currentSelection:selection},llm:{async prepareCall(config,sig,configure){
    assert.equal(sig.aborted,false)
    calls.prepares++
    const limits=configure(config,{reasoning:{efforts:[{id:'max'}]}})
    assert.equal(limits.reasoningEffort,'max')
    return {config,async *stream(request){
      calls.model++;calls.request=request
      yield {type:'reasoning-delta',text:'must never surface'}
      yield {type:'block-end',block:{type:'thinking',text:'must never surface'}}
      yield {type:'block-end',block:{type:'text',text:'可依据质控结果评估基质偏差。'}}
      yield {type:'usage',usage:{inputTokens:51,cacheReadTokens:28,outputTokens:17}}
      yield {type:'finish',reason:{kind:options.kind||'stop'}}
    }}
  }}}
 const lookup=async args=>{
    calls.lookup.push(args)
    return JSON.stringify(options.failLit?{literatureError:'离线'}:{literature:{hitCount:7,query:args.query,results:[]}})
 }
 const price=async()=>{calls.price++;return options.failPrice?{state:'failed'}:{state:'verified',price:99,date:'2026-12-18'}}
 return {calls,run:createRunner({host,products,china,evidence,lookup,price,supplier:async()=>({state:'failed'})}),host}
}
test('walking from design to materials never sends the private goal to public databases',async()=>{
 const {calls,run}=setup()
 const result=await run(design)
 assert.deepEqual(result.guide.items.map(i=>i.name),['23246','23225','P0007','FPT010'])
 assert(!JSON.stringify(calls.lookup).includes('私有课题'))
 assert.equal(calls.prepares,0)
 assert.equal(calls.lookup[0].query,design.term)
 assert.match(result.guide.finding,/未给出/)
 assert.equal(designFor('病毒感染模型 BCA'),null)
 await assert.rejects(run({...design,goal:'高危病原研究 BCA'}))
 await assert.rejects(run({...design,term:'https://example.net'}))
 assert.equal(calls.lookup.length,1)
})
test('evidence, repeat cache, explicit refresh and duplicate SKU removal do not invoke a model',async()=>{
 const {run,calls}=setup()
 const result=await run({...product,keys:[...product.keys,product.keys[0]]})
 assert.equal(result.rows.length,3)
 assert.equal(result.rows[0].reviewed.length,2)
 assert.equal(result.rows[1].reviewed.length,1)
 assert.match(result.rows[2].fact,/购买/)
 assert.equal(result.rows[2].reviewed.length,0)
 assert.equal(calls.model,0)
 assert.equal((await run(product)).reused,6)
 assert.equal((await run({...product,refresh:true})).reused,0)
 assert.equal(calls.price,6)
 assert.equal(calls.lookup.length,6)
 await assert.rejects(run({op:'products',keys:['https://localhost']}))
 await assert.rejects(run({op:'products',keys:Array(5).fill(product.keys[0])}))
 await assert.rejects(run(product,AbortSignal.abort()))
 assert.equal(calls.model,0)
})
test('a failed provider never becomes a verified cache hit',async()=>{
 const {run,calls}=setup({failLit:true,failPrice:true})
 await run(product)
 assert.equal((await run(product)).reused,0)
 assert.equal(calls.price,6)
 assert.equal(calls.lookup.length,6)
})
test('one-use ticket, bounded one-shot, no tools, usage visible and no reasoning text',async()=>{
 const {run,calls}=setup()
 await assert.rejects(run({op:'synthesize',ticket:'random',text:'arbitrary input'}))
 const data=await run(product)
 assert(JSON.stringify(briefing(data)).length<=limits.inputChars)
 const input={op:'synthesize',ticket:data.ticket,text:'not accepted'}
 const settled=await Promise.allSettled([run(input),run(input)])
 assert.equal(settled.filter(s=>s.status==='rejected').length,1)
 const response=settled.find(s=>s.status==='fulfilled').value
 assert.equal(response.usage.total,96)
 assert(!JSON.stringify(response).includes('must never surface'))
 assert.equal(calls.prepares,1)
 assert.equal(calls.model,1)
 assert.equal(calls.request.maxTokens,4096)
 assert.equal(calls.request.messages.length,1)
 assert.equal(calls.request.tools,undefined)
 assert(!calls.request.messages[0].content[0].text.includes('not accepted'))
 assert.equal(calls.request.reasoningEffort,'max')
 assert.equal(metered(null),null)
 assert.equal(metered({inputTokens:-1,outputTokens:0}),null)
})
test('truncated or interrupted answer is not displayed as a conclusion and is not retried',async()=>{
 const {run,calls}=setup({kind:'max-tokens'})
 const data=await run(design)
 const review=await run({op:'synthesize',ticket:data.ticket})
 assert(!review.answer&&review.problem)
 assert.equal(review.usage.total,96)
 assert.equal(calls.model,1)
 await assert.rejects(run({op:'synthesize',ticket:data.ticket}))
 assert.equal(calls.model,1)
})
test('tool check compacts original sources and never accepts arbitrary endpoints',async()=>{
 const {run,calls}=setup()
 const tool=toolFacade(products,china,run,()=>assert.fail())
 const r=JSON.parse(await tool({query:'Micro BCA',verify:true,domestic:true}))
 assert.equal(r.reviewed,3)
 assert.equal(r.products[2].domestic.rows[0].brand,'G-Biosciences')
 assert.match(r.products[0].referenceUrl,/PMC12738067/)
 assert.equal(calls.model,0)
 const codec=descriptors[0].parameters[0].codec.create()
 assert.throws(()=>codec.parse('a'.repeat(7000)))
 assert.throws(()=>codec.parse({op:'any'}))
})
test('NCBI uses public methods field then broadens ONLY on a documented zero',async()=>{
 const p=get('CW2011S')
 const events=[]
 const mock=async(url,opts)=>{
   const u=new URL(url)
   events.push(u)
   assert.equal(opts.redirect,'error')
   assert.equal(u.hostname,'eutils.ncbi.nlm.nih.gov')
   if(events.length===1)return Response.json({esearchresult:{count:'0',idlist:[]}})
   if(events.length===2)return Response.json({esearchresult:{count:'2',idlist:['123','123']}})
   return Response.json({result:{123:{uid:'123',pubdate:'2022 Feb',title:'Test',articleids:[{idtype:'pmcid',value:'PMC123'}]}}})
 }
 const r=await pmcSearch(p.sku,p,signal,mock,async()=>{})
 assert.match(events[0].searchParams.get('term'),/\[METH\]/)
 assert.doesNotMatch(events[1].searchParams.get('term'),/\[METH\]/)
 assert.equal(r.results.length,1)
 assert.equal(r.results[0].pmcid,'PMC123')
 assert.equal(r.mode,'fulltext')
 assert(r.primaryLink.startsWith('https://europepmc.org/'))
 assert(!pmcTerm('milk [ti]',null).includes('[ti]'))
 assert.equal(pmcTerm('23235',get('23235')).includes('"Pierce"[METH]'),true)
})
test('bad NCBI metadata or injected identifiers cannot be treated as zero results',async()=>{
 await assert.rejects(pmcSearch('milk',null,signal,async()=>Response.json({esearchresult:{count:'1',idlist:['../x']}}),async()=>{}))
 await assert.rejects(pmcSearch('milk',null,signal,async()=>Response.json({error:'rate limit'}),async()=>{}))
})
test('healthy primary avoids fallback, slow primary is cancelled and user cancellation wins',async()=>{
 let backup=0,stopped=false
 const primary=async()=>({hitCount:2})
 await quickSearch('milk',null,signal,{delay:25,primary,backup:async()=>{backup++}})
 await sleep(35)
 assert.equal(backup,0)
 const value=await quickSearch('milk',null,signal,{delay:1,
   primary:async(q,p,signal)=>{try{await sleep(1000,undefined,{signal})}finally{stopped=true}},
   backup:async()=>({source:'NCBI PMC',hitCount:3})})
 assert.equal(value.source,'NCBI PMC')
 await sleep(10)
 assert(stopped)
 await assert.rejects(quickSearch('milk',null,AbortSignal.abort(),{primary}))
})

test('detail reads a single indexed SKU without price, AI or a reusable synthesis ticket',async()=>{
 const {run,calls}=setup()
 const detail={op:'literature',key:product.keys[0],query:'do not send my private topic'}
 const result=await run(detail)
 assert.equal(result.hitCount,7)
 assert.equal(result.reused,false)
 assert.equal(result.ticket,undefined)
 assert.equal(calls.price,0)
 assert.equal(calls.lookup.length,1)
 assert.equal(calls.lookup[0].query,'23235')
 assert.equal((await run(detail)).reused,true)
 assert.equal((await run(product)).reused,1)
 assert.equal((await run({...detail,refresh:true})).reused,false)
 assert.equal(calls.lookup.length,4)
 assert.equal(calls.model,0)
 await assert.rejects(run({op:'literature',key:'unlisted topic'}))
 await assert.rejects(run(detail,AbortSignal.abort()))
 assert.equal(calls.lookup.length,4)
})
test('detail view leaves offline literature unknown and skips unsuccessful cache entries',async()=>{
 const {run,calls}=setup({failLit:true})
 const detail={op:'literature',key:product.keys[0]}
 const r=await run(detail)
 assert.equal(r.hitCount,undefined)
 assert.equal(r.error,'离线')
 assert.equal((await run(detail)).reused,false)
 assert.equal(calls.model,0)
 assert.equal(calls.lookup.length,2)
})
test('a 503 from the primary index allows a genuine labeled backup result',async()=>{
 const primary=async()=>{throw Object.assign(Error('unavailable'),{status:503})}
 const backup=async()=>({source:'NCBI PMC',hitCount:12,results:[{pmcid:'PMC9513457'}]})
 const row=await quickSearch(get('P0012S').sku,get('P0012S'),signal,{primary,backup,delay:300})
 assert.equal(row.source,'NCBI PMC')
 assert.equal(row.hitCount,12)
 assert.equal(row.results[0].pmcid,'PMC9513457')
})
