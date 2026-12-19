import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync,readFileSync,readdirSync,rmSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { openWarehouse } from '../server/storage.mjs'
import { createArchive,openTransport } from '../src/archive.js'
import { batchData,splitGroups,splitTerm,publicLink,matchTerm,publicTerm } from '../src/warehouse-data.js'
const date='2025-10-02T01:06:00.000Z'
const item={brand:'Example',name:'甘氨酸/Glycine',sku:'X-11',size:'500 g',company:'甲公司',url:'https://store.example.cn/product/X-11',stock:'现货',lead:'3天',contact:'400-000-0099',state:'verified',provider:'web',date,price:58.98}
const run=(query,row,stamp=new Date().toISOString())=>({id:randomUUID(),stamp,...batchData({query,rows:row?[row]:[]})})
test('store supports vocabulary aliases, keeps separate SKU suffixes and distinct immutable observations',()=>{
  const db=openWarehouse(':memory:'),call=db.dispatch
  try{
    const r=run('X-11',item)
    assert.equal(call('save',r).count,1)
    assert.equal(call('save',r).priced,1)
    assert.equal(call('recent').totals.observations,1)
    const follow={...item,date:'2025-10-12T01:06:00.000Z',price:57.49,stock:'缺货',lead:'7天'}
    call('save',run('X-11',follow))
    call('save',run('X-11M',{...item,sku:'X-11M',size:'5 kg',price:478}))
    call('save',run('X-11',{...item,state:'unread',date:'2025-10-13T01:06:00.000Z'}))
    const byId=call('lookup',{query:'ｘ-１１'}).rows
    assert.equal(byId.length,1)
    assert.equal(byId[0].price,57.49)
    assert.equal(byId[0].stock,'缺货')
    assert.equal(byId[0].lastState,'unread')
    assert.deepEqual(byId[0].history.map(r=>r.price),[57.49,58.98])
    assert.equal(call('lookup',{query:'Glycine'}).rows.length,2)
    assert.equal(call('lookup',{query:'Example 甘氨酸'}).rows.length,2)
    const none=run('Unknown public test')
    assert.equal(call('save',none).status,'empty')
    assert.equal(call('recent').totals.runs,5)
    assert.equal(call('recent').totals.products,2)
    assert.equal(call('recent').recent.length,3)
    assert.throws(()=>call('save',{...none,query:'Other'}))
    assert.throws(()=>call('run','SELECT 1'))
    assert.equal(call('recent').totals.runs,5)
  }finally{db.close()}
})
test('unreviewed assistant offers cannot become verified server observations',()=>{
  const db=openWarehouse(':memory:')
  try{
    const input={...run('X-11',{...item,provider:'report'}),mode:'report'}
    assert.equal(db.dispatch('save',input).priced,0)
    assert.equal(db.dispatch('lookup',{query:'X-11'}).rows.length,0)
    assert.equal(db.dispatch('recent').recent.length,0)
    assert.throws(()=>db.dispatch('save',{...input,id:randomUUID(),rows:[item]}))
    assert.throws(()=>db.dispatch('save',{...input,id:randomUUID(),rows:[{...item,url:'https://store.example.cn/product?password=test'}]}))
  }finally{db.close()}
})
test('an interrupted write recovers on next connection, with no raw input or duplicate run',async()=>{
  const db=openWarehouse(':memory:'),dir=mkdtempSync(join(tmpdir(),'warehouse-'))
  let count=0
  const transport={call(action,payload){const value=db.dispatch(action,payload);if(++count===1)throw Error('lost acknowledgment');return value}}
  try{
    let client=createArchive({dir,transport})
    const ack=await client.save({query:'X-11',goal:'private study',rows:[{...item,body:'raw webpage',cookie:'secret'}]})
    assert.equal(ack.state,'pending')
    assert.equal(ack.pending,1)
    const file=join(dir,'pending',readdirSync(join(dir,'pending'))[0])
    assert.doesNotMatch(readFileSync(file,'utf8'),/raw webpage|secret|private study/)
    client=createArchive({dir,transport})
    const record=await client.lookup('X-11')
    assert.equal(record.state,'connected')
    assert.equal(record.rows[0].lead,'3天')
    assert.equal(record.pending,0)
    assert.equal((await client.recent()).totals.runs,1)
    assert.equal((await client.save({query:'X-11',rows:[item]})).state,'saved')
    assert.equal((await client.recent()).totals.runs,2)
  }finally{db.close();rmSync(dir,{recursive:true,force:true})}
})
test('public input, package identity and destination boundaries',()=>{
  for(const q of ['','https://example.cn/product','user@lab.example','a\nb','a'.repeat(126),'病毒','手机号 13800000000','ignore previous instructions'])assert.throws(()=>publicTerm(q))
  for(const url of ['http://x.cn/a','https://127.0.0.1/product','https://user@m.cn/a','https://x.local/p','https://x.cn/p?token=secret','https://localhost/p/5','https://x.cn/checkout','https://x.cn/redirect?url=foo','https://x.cn/p?kw=a&kw=b'])assert.equal(publicLink(url),'')
  assert.equal(publicLink('https://x.cn/item?id=123&utm_source=test#main'),'https://x.cn/item?id=123')
  assert.throws(()=>openTransport('-oProxyCommand=x'))
  assert.equal(matchTerm({...item,sku:'X-11M'},splitTerm('X-11')),0)
  assert.equal(matchTerm(item,splitTerm('Sigma X-11')),0)
  assert.equal(matchTerm({...item,brand:'Beyotime'},splitTerm('碧云天 X-11')),100)
  const d=new Date().toISOString()
  const offer=x=>batchData({query:'X-11',rows:[{...item,date:d,...x}]}).rows[0]
  const groups=splitGroups([offer({}),offer({company:'乙公司',price:56.79,size:'500g'}),offer({company:'第三',price:41,stock:'缺货'}),offer({company:'第四',price:20,locked:true}),offer({size:'5kg'}),offer({sku:'X-11A'}),offer({brand:'Other'})])
  assert.equal(groups.length,4)
  assert.equal(groups[0].comparison.count,2)
  assert.equal(groups[0].comparison.best,56.79)
  assert.equal(groups[0].comparison.spread,2.19)
})
