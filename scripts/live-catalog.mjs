// Opt-in public-network demo. This test never loads a real SSH profile or a model.
import {openWarehouse} from '../server/storage.mjs'
import {createArchive} from '../src/archive.js'
import {createAntibodies,compactAntibodies} from '../src/ab-service.js'
import {createCatalog} from '../src/ab-sources.js'
import {normalizeProfile,profileKey,citedCount} from '../src/antibodies.js'
import {priceRows} from '../src/ab-evidence.js'
import {lookup} from '../index.js'
import atlas from '../src/atlas-cards.json' with {type:'json'}
import market from '../src/brand-cards.json' with {type:'json'}
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const dir='build/demo-sources'
mkdirSync(dir,{recursive:true,mode:0o700})
const w=openWarehouse(':memory:')
const archive=createArchive({dir:mkdtempSync(dir+'/trial-'),transport:{call:async(action,payload)=>w.dispatch(action,payload)}})
const engine=createAntibodies({archive,cards:[...atlas,...market].map(normalizeProfile),lookup,catalog:createCatalog()})
const chosen=['SOX2','SLC25A20','HNRNPA1','VIM','TOMM20']
try{
  for(const query of chosen.filter(q=>process.argv.length===2||process.argv.slice(2).includes(q))){
    const run=randomUUID(),start=Date.now()
    let revision=0,first
    const timer=setInterval(async()=>{
      const part=await engine({query,op:'antibodyProgress',run,after:revision})
      if(part.update){revision=part.revision;first??=Date.now()-start}
    },450)
    let data
    try{data=await engine({query,op:'antibodies',run})}
    finally{clearInterval(timer)}
    assert.equal(data.receipt.state,'saved')
    assert.equal(data.target,query)
    assert(data.cards.every(r=>r.gene===query))
    assert.equal(new Set(data.cards.map(profileKey)).size,data.cards.length)
    const h=await engine({query,op:'antibodyHistory'})
    assert.equal(h.cards.length,data.cards.length)
    assert(h.cards.every(r=>!priceRows(r).length))
    assert.equal(data.summary.links,data.cards.reduce((n,r)=>n+citedCount(r),0))
    const demo={query,cards:data.cards,stamp:data.stamp,summary:data.summary}
    console.log(query,JSON.stringify({total:data.cards.length,...data.summary,pricedRows:data.receipt.priced,ms:data.ms,first,requests:data.requests,compact:JSON.stringify(compactAntibodies(data)).length,missing:data.sources.filter(x=>x.failed).map(x=>x.id)}))
    assert(data.cards.length>1&&data.summary.figures>0&&data.summary.priced>0)
    writeFileSync(dir+'/'+query+'.json',JSON.stringify(demo),{mode:0o600})
  }
}finally{w.close()}
