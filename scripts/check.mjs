import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const pkg=JSON.parse(readFileSync('package.json'))
const file=pkg.name+'-'+pkg.version+'.tgz'
const tarball='build/'+file
const files=execFileSync('tar',['tzf',tarball],{encoding:'utf8'}).trim().split(/\r?\n/)
const expected=['LICENSE','NOTICE.md','src/ab-names.js','src/ab-genes.json','src/ab-evidence.js','src/ab-parsers.js','src/ab-sources.js','src/archive.js','src/warehouse-data.js','src/warehouse-pages.js','src/warehouse-web.js','src/warehouse.js','src/antibodies.js','src/ab-providers.js','src/atlas.js','src/ab-service.js','src/atlas-cards.json','src/brand-cards.json','package.json','index.js','cordis.patch.yml','assets/icon.png','assets/icon.svg','lib/client.js','locale/en.json','locale/zh.json','src/wire.js','src/rpc.js','src/china.json','src/china.js','src/fast.js','src/prices.js','src/commercial.json','src/cn-live.js','src/sourcing.js','src/reports.js','src/model.js','src/design.js','src/procure.js','src/fastsearch.js','src/core.js','src/catalog.json','src/evidence.json','skills/reagentlens/SKILL.md','docs/METHODS.md','docs/catalog.md','README.md','PRIVACY.md']
assert.deepEqual([...files].sort(),expected.map(f=>'package/'+f).sort())
assert.equal(pkg.dsh.bundle.patch,'./cordis.patch.yml')
assert.match(readFileSync('cordis.patch.yml','utf8'),/name: dsh-reagentlens/)
assert.ok(pkg.keywords.includes('dsh-plugin'))
for(const f of expected){
  const bytes=execFileSync('tar',['xOzf',tarball,'package/'+f],{maxBuffer:5*1024*1024})
  assert.ok(bytes.equals(readFileSync(f)),f+' differs from built source')
  if(!f.endsWith('.png'))assert.doesNotMatch(bytes.toString(),/\/home\/[^\s/]+\/apps|[\w-]+@(?:\d{1,3}\.){3}\d{1,3}|\.host-test\/run\.|sk-[A-Za-z0-9]{20,}|token=[a-z0-9]{16,}|BEGIN [A-Z ]*PRIVATE KEY/i)
}
const hashes=[file,'ReagentWarehouse.html'].map(f=>createHash('sha256').update(readFileSync('build/'+f)).digest('hex')+'  '+f).join('\n')+'\n'
writeFileSync('build/SHA256SUMS',hashes)
console.log('PASS allowlist and archive byte comparison for '+files.length+' files\n'+hashes)
