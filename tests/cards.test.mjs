import {test} from 'node:test'
import assert from 'node:assert/strict'
import {collectCards} from '../src/cards.js'
const call=(seq,name='reagent_list',subCalls=[])=>({kind:'tool-result',name,seq,subCalls,content:[{type:'text',text:'{}'}]})
test('desktop PTC and direct results share turn scope, order and boundary',()=>{
  const single=call(50)
  const root=call(48,'run_code',[call(46,'reagent_quotes'),call(45,'other',[call(39)]),call(40,'reagent_lookup')])
  const data=[{root:single},{root},{root:{...root}}]
  assert.deepEqual(collectCards(data).map(b=>b.seq),[39,46,50])
  assert.deepEqual(collectCards(data,45).map(b=>b.seq),[39])
  assert.deepEqual(collectCards([]),[])
})
test('reject errors, other tools and untrusted missing results, tolerate partial and cyclic subtrees',()=>{
  const pending={phase:'start',name:'run_code',subCalls:[{...call(3),isError:true},call(7)]}
  pending.subCalls.push(pending)
  const rows=[{root:pending},{root:call(4,'web_fetch')},{root:{...call(5),content:null}},{root:{...call(6),seq:NaN}}]
  assert.deepEqual(collectCards(rows).map(b=>b.seq),[7])
})

test('show only corroborated public identifiers from successful paired lookups',()=>{
  const lead={pmcid:'PMC4321',sku:'PC.10',section:'方法',brandTerm:'Example',passageOffset:0,url:'javascript:alert(1)'}
  const item={pmcid:lead.pmcid,openAccess:true,productLead:lead}
  const packet=results=>({root:{...call(41,'reagent_lookup'),content:[{type:'text',text:JSON.stringify({literature:{mode:'manufacturer+sku',results}})}]}})
  const data=collectCards([packet([item])])
  assert.deepEqual(data,[{kind:'product-leads',seq:41,leads:[{pmcid:'PMC4321',sku:'PC.10',section:'方法',brand:'Example',offset:0}]}])
  assert.equal(collectCards([packet([{...item,openAccess:false},{...item,pmcid:'PMC9999'},{...item,pmcid:'../',productLead:{...lead,pmcid:'../'}}])]).length,0)
})
