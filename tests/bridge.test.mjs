import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {registerFast} from '../src/rpc.js'
import {clientBridge,reasons} from '../src/bridge.js'
import {protocol,serviceKey} from '../src/wire.js'
import {createArchive} from '../src/archive.js'
import {openWarehouse} from '../server/storage.mjs'

test('desktop handshake checks the archive without a model, reading records or repeating user requests',async t=>{
 const db=openWarehouse(':memory:')
 const dir=mkdtempSync(join(tmpdir(),'reagent-bridge-'))
 const actions=[]
 const archive=createArchive({dir,transport:{call(action,data){actions.push(action);return db.dispatch(action,data)}}})
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true})})
 let service,select,unmounted=0,methods=0,models=0
 const host={inject(keys,on){
  if(keys.includes('llm')){select=on;return}
  assert.deepEqual(keys,['typert'])
  return on({typert:{register(x){assert.equal(x.invocations[0].namespace,serviceKey)}},provide(key,value){
    assert.equal(key,serviceKey);service=value
  }})
 }}
 registerFast(host,providers=>async request=>{
   methods++
   if(request.op==='recent')return archive.recent()
   return providers.agentDefaultModel.currentSelection()
 },archive)
 assert.equal(typeof service.run,'function')
 const ctx={remote:{async $mount(definition){
  assert.equal(definition.descriptors[0].service,serviceKey)
  await pause(15)
  return async()=>{unmounted++}
 }},inject(keys,on){
   assert.deepEqual(keys,['remote.'+serviceKey])
   return {dispose:on({remote:{[serviceKey]:{run:async(...args)=>({ok:true,value:await service.run(...args)})}}})}
 }}
 const bridge=clientBridge(ctx)
 t.after(()=>bridge.dispose())
 const check=await bridge.rpc({op:'status'})
 assert.deepEqual(check,{ready:true,protocol,state:'connected'})
 assert.deepEqual(actions,['health'])
 assert.equal(methods,0)
 assert.equal(bridge.snapshot(),'服务器已连接')
 assert.equal((await bridge.rpc({op:'recent'})).state,'connected')
 assert.deepEqual(actions,['health','recent'])
 assert.deepEqual(await bridge.rpc({op:'getModel'}),{})
 const off=select({agentDefaultModel:{currentSelection(){models++;return {model:'selected'}}},llm:{}})
 assert.equal((await bridge.rpc({op:'getModel'})).model,'selected')
 off()
 assert.deepEqual(await bridge.rpc({op:'getModel'}),{})
 assert.equal(models,1)
 await bridge.dispose()
 assert.equal(unmounted,1)
})
test('a failed mount, a withdrawn host and an incompatible client are distinguished without retries of user actions',async()=>{
 const failed=clientBridge({remote:{async $mount(){throw Error('example private runtime message')}}})
 await assert.rejects(failed.rpc({op:'recent'}),e=>e.kind==='mount'&&!e.message.includes('private'))
 assert.equal(failed.snapshot(),reasons.mount)
 await failed.dispose()
 let calls=0
 const bridge=clientBridge({remote:{async $mount(){}},inject(keys,on){
   on({remote:{[serviceKey]:{run:async()=>{
     calls++
     if(calls===1)return {ok:false,error:{code:'gateway/definition-unavailable'}}
     return {ok:true,value:JSON.stringify({ok:true,value:{ready:true,protocol:'old'}})}
   }}}})
 }})
 await assert.rejects(bridge.rpc({op:'model'}),e=>e.kind==='withdrawn')
 assert.equal(calls,1)
 await assert.rejects(bridge.rpc({op:'status'}),e=>e.kind==='incompatible')
 await assert.rejects(bridge.rpc({op:'recent'},AbortSignal.abort()),e=>e.name==='AbortError')
 assert.equal(calls,2)
 await bridge.dispose()
})
test('archive health is private, opt-in and does not read records on an offline server',async()=>{
 const archive=createArchive({dir:join(tmpdir(),'missing-warehouse-config-fixture')})
 assert.equal(await archive.health(),'disabled')
 const actions=[]
 const offline=createArchive({transport:{call(op){actions.push(op);throw Error('unreachable')}}})
 assert.equal(await offline.health(),'offline')
 assert.deepEqual(actions,['health'])
})
