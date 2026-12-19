import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {channelExport,companyExport,unpackChina,findChannels,shortChannels} from '../src/china.js'
const input=JSON.parse(readFileSync('src/china.json'))
const products=JSON.parse(readFileSync('src/catalog.json'))
const {rows,checked}=unpackChina(input)
const firms=rows.filter(r=>r.type==='厂家列名')
const agents=companyExport(rows,checked).slice(1)

test('manufacturer offices are explicitly scoped and do not attest self-listings',()=>{
  assert.equal(new Set(firms.map(r=>r.brand)).size,Object.keys(input.brandOffices).length)
  assert.ok(firms.every(r=>r.office&&r.office.label&&r.office.contact))
  assert.ok(rows.every(r=>r.type==='厂家列名'||!r.office))
  for(const r of Object.values(input.brandOffices)){
    const u=new URL(r.url)
    assert.equal(u.protocol,'https:')
    assert.ok(!u.username&&!u.password&&!u.port&&!u.hash)
    assert.doesNotMatch(r.contact,/(?:^|\D)1[3-9]\d{9}(?!\d)|^[=+\-@]/)
  }
  assert.ok(input.rows.every(r=>!Object.hasOwn(r,'office')))
})
test('an indirect brand contact stays separate from an unknown distributor phone',()=>{
  const matching=findChannels(rows,products,{query:'Huabio',province:'江苏',city:'徐州'}).filter(r=>/徐州药石/.test(r.company))
  assert.equal(matching.length,1)
  assert.ok(!matching[0].contact)
  const [,r]=channelExport(matching,checked)
  assert.equal(r[6],'')
  assert.match(r[12],/market@huabio.cn/)
  assert.equal(r[13],'https://huabio.cn/pages/contact-us')
  const [,f]=companyExport(matching,checked)
  assert.equal(f[4],'')
  assert.match(f[8],/Huabio .*market@huabio.cn/)
  assert.equal(f[9],r[13])
})
test('office numbers map only to the relevant verified channel and are available offline',()=>{
  const match=findChannels(rows,products,{query:'天津希恩思奥普德'})
  const [,r]=channelExport(match,checked)
  assert.equal(r[6],'022-59185900-6029')
  assert.match(r[12],/021-67121386/)
  assert.match(r[8],/NorthDistributor/)
  assert.ok(agents.filter(a=>a[4]).length>=72)
  assert.ok(agents.every(a=>a[8]&&a[9]&&a.length===10))
  assert.ok(channelExport(rows,checked).every(r=>r.length===14))
  const t=shortChannels(match,checked,1)
  assert.equal(t.rows[0].contact,'022-59185900-6029')
  assert.ok(!('office' in t.rows[0]))
})
test('a company with multiple suppliers retains each brand source and direct contacts only',()=>{
  const amy=agents.find(a=>a[0]==='武汉艾美捷科技有限公司')
  assert.match(amy[8],/G-Biosciences/)
  assert.match(amy[8],/Cayman Chemical/)
  assert.doesNotMatch(amy[4],/custserv@caymanchem.com/)
  assert.doesNotMatch(amy[8],/TCI/)
  assert.match(amy[9],/gbiosciences.com\/Terms-and-Conditions/)
  assert.equal(new Set(amy[8].split(' | ')).size,amy[8].split(' | ').length)
})
