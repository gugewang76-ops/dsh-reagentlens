// Only used by the isolated scratch profile in host-test.sh. No model or user data.
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'

import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
// Chrome uses Unix domain sockets under TMPDIR; host test paths may exceed SUN_LEN.
if(process.env.HOST_TEST_DIR) process.env.TMPDIR='/tmp'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:true,chromiumSandbox:true,args:['--disable-dev-shm-usage']})
const page=await browser.newPage({viewport:{width:1420,height:965},locale:'zh-CN',acceptDownloads:true})
const url=process.argv[2]||'file://'+resolve('build/ReagentWarehouse.html')
const isHost=url.startsWith('http')
const scrub=x=>String(x).replace(/token=[^&#\s]+/g,'token=[redacted]')
page.on('pageerror',e=>console.error('runtime',scrub(e.message).slice(0,350)))
page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),scrub(m.text()).slice(0,240))})
page.setDefaultTimeout(13000)
const btn=name=>page.getByRole('button',{name,exact:true}).first()
if(!process.env.HOST_TEST_DIR||!process.env.DSH_HOME.startsWith(process.env.HOST_TEST_DIR+'/')||!/^http:\/\/127\.0\.0\.1:\d+\//.test(url))throw Error('isolated environment only')
try{
  await page.goto(url,{waitUntil:'domcontentloaded'})
  if(isHost) {
    const next=page.getByRole('button',{name:/^(继续|Continue)$/}).first()
    if(await next.isVisible().catch(()=>false) || await next.waitFor({timeout:6500}).then(()=>true,()=>false)) await next.click()
    await page.getByText('开始使用',{exact:true}).first().waitFor({timeout:4000}).catch(()=>{})
    await page.keyboard.press('Escape')
    await btn('添加工作区').click({timeout:6000})
    await btn('打开').click({timeout:6000})
    await page.getByText(/^(试剂仓库|Reagent Warehouse|试剂镜|ReagentLens)$/).first().click({timeout:9500})
  }
  await page.locator('.rl-body').waitFor()

  const name=()=>page.getByText(/^(试剂仓库|Reagent Warehouse)$/).first()
  const summary=page.locator('.rw-recent summary').first()
  const observe=async phase=>{
    await page.locator('.ab-panel').first().waitFor({timeout:8000})
    await summary.getByText(/未配置服务器|服务器未连接|DSH 服务未就绪|服务连接|尚未|后台|请重启|连接异常|升级/).first().waitFor({timeout:13000}).catch(()=>{})
    await page.waitForTimeout(800)
    const value=await summary.innerText()
    console.log(phase,'status',value.replace(/\s+/g,' '),'version',await page.locator('.ab-paths').first().innerText().then(t=>t.includes('原厂图册与产品页')?'new':'old'))
    return value
  }
  const legacy=process.env.TEST_UPGRADE_FROM.startsWith('0.3.')
  if(!legacy){
    const first=await observe('Cold')
    assert.match(first,/未配置服务器/)
  }else console.log('Cold legacy reagent panel active')
  const target=process.argv[3]
  if(!target||!target.endsWith('.tgz')||!target.startsWith(resolve('build')+'/dsh-reagentlens-'))throw Error('expected trial archive')
  const cli=join(process.env.DSH_MODULES,'@deepseek-ai/dsh/lib/bin.js')
  // DSH performs a hot package update as a distinct unload and load.
  const runCLI=args=>execFileSync(process.execPath,[cli,'plugin','--profile','reagentlens-check',...args],{env:{...process.env,npm_config_ignore_scripts:'true',pnpm_config_ignore_scripts:'true'},cwd:join(process.env.HOST_TEST_DIR,'work'),timeout:30000,stdio:'pipe'})
  runCLI(['remove','dsh-reagentlens'])
  await page.getByText(/^(试剂仓库|Reagent Warehouse|试剂镜|ReagentLens)$/).first().waitFor({state:'hidden',timeout:16000})
  console.log('PASS old panel unloaded')
  await page.waitForTimeout(1100)
  execFileSync(process.execPath,[cli,'plugin','--profile','reagentlens-check','add',target,'--ignore-scripts'],{cwd:join(process.env.HOST_TEST_DIR,'work'),timeout:30000,stdio:'pipe'})
  await page.waitForTimeout(4800)
  if(!await summary.isVisible()){await name().click({timeout:11500})}
  const hot=await observe('Hot')
  console.log('Hot signal',await page.locator('span[role=img][title]').evaluateAll(list=>list.map(x=>x.title).filter(s=>/DSH|服务器/.test(s))))
  await page.reload({waitUntil:'domcontentloaded'})
  if(!await summary.isVisible())await name().click({timeout:15000})
  const cold=await observe('Reload')
  assert.match(hot,/未配置服务器/)
  assert.match(cold,/未配置服务器/)
  const indicator=page.locator('span[role="img"][title="DSH 已连接，未配置服务器"]').first()
  await indicator.waitFor({timeout:6000})
  console.log('PASS archive status with plugin replacement and page reload')
}catch(err){
 console.error('UI error',scrub(err.stack||err.message).slice(0,540))
 process.exitCode=1
}finally{await browser.close()}
