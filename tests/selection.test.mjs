import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sheet,quotes} from '../index.js'
import {materialInfo,search} from '../src/core.js'
const catalog=JSON.parse(readFileSync('src/catalog.json'))
test('replay legacy ungrounded SKU attribution conservatively in both host and UI',async()=>{
  const old={name:'23246',role:'Bradford 候选；文献用同款在板上测定；兼容性待核。'}
  const info=materialInfo(old,catalog)
  assert.ok(info.candidate)
  assert.match(info.product,/Thermo Fisher.*Bradford/)
  assert.match(info.source,/thermofisher\.cn.*23246$/)
  assert.match(info.role,/兼容性待核/)
  assert.doesNotMatch(info.role,/用同款/)
  const out=JSON.parse(await sheet({title:'材料',items:[old,{name:'XZ7777',role:'研究使用了该货号。'}]}))
  assert.equal(out.items[0].role,info.role)
  assert.match(out.items[1].evidenceStatus,/候选/)
  assert.doesNotMatch(out.items[1].role,/使用了该货号/)
  assert.equal(materialInfo(out.items[0],catalog).role,info.role)
})
test('all recent examples link to their own manufacturer page and catalog price',()=>{
  for(const [id,price] of [['23225',3088],['23235',3021],['23246',2300],['P0007',23.5],['FPT010',5.7],['CW2011S',398],['786-572',289]]){
    const rows=search(catalog,id)
    assert.equal(rows.length,1)
    assert.equal(rows[0].packs[0].price,price)
    assert.equal(materialInfo({name:id,role:'示例'},catalog).source,rows[0].url)
  }
  assert.equal(search(catalog,'Micro BCA','试剂盒','CN').length,2)
  assert.equal(search(catalog,'Micro BCA','试剂盒','US')[0].sku,'786-572')
})

test('rendered labels keep trademarks and CJK punctuation while matching remains normalised',async()=>{
  const offers=[{name:'Micro BCA™',brand:'Example',size:'1 L',date:'2026-01-01',note:'规格待核，页面注明优惠。',region:'CN',currency:'CNY',sku:'SKU1',source:'https://example.org/test'}]
  assert.equal(JSON.parse(await quotes({offers})).offers[0].name,offers[0].name)
})
