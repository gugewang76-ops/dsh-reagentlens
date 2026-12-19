// Controlled transport failure on a real React panel. Runs locally, no site,
// provider or model traffic, and is absent from the distributable package.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {createRunner} from '../src/fast.js'
import products from '../src/catalog.json' with {type:'json'}
import evidence from '../src/evidence.json' with {type:'json'}
import raw from '../src/china.json' with {type:'json'}
import {unpackChina} from '../src/china.js'
const china=unpackChina(raw)
const calls={official:0,merchant:0,paper:0,model:0}
let merchantDown=true
const date=new Date().toISOString()
const run=createRunner({products,china,evidence,host:{agentDefaultModel:{currentSelection:()=>({model:'local test'})}},
  lookup:async()=>{calls.paper++;return JSON.stringify({literature:{query:'23225',results:[],hitCount:0}})},
  price:async()=>{calls.official++;return {state:'verified',price:3088,date}},
  supplier:async d=>{
    calls.merchant++
    if(d.site==='baoxin'&&merchantDown)return {state:'failed',date,note:'页面访问超时'}
    return {state:'verified',date,packs:d.packs}
  },
  model:async()=>{calls.model++;throw Error('Unintended model request')}
})
const {outputFiles}=await build({
 stdin:{contents:`import React from 'react'
  import {createRoot} from 'react-dom/client'
  import {init,Panel} from './src/panel.jsx'
  createRoot(document.getElementById('app')).render(<Panel session={{current:init()}} rpc={input=>window.checkQuotes(input)}/>)`,loader:'jsx',resolveDir:process.cwd()},
 write:false,bundle:true,format:'iife',platform:'browser',target:'es2022',loader:{'.css':'text'},define:{'process.env.NODE_ENV':'"production"'}
})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:true,chromiumSandbox:true,args:['--disable-dev-shm-usage']})
try{
 const page=await browser.newPage({viewport:{width:980,height:850},locale:'zh-CN'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(6000)
 await page.route('**/*',route=>route.abort())
 let historyCalls=0
 await page.exposeFunction('checkQuotes',input=>{
   if(input.op!=='recent')return run(input)
   if(++historyCalls===1)throw Error('desktop host not yet ready')
   if(historyCalls===2)return {state:'offline',recent:[]}
   if(historyCalls===3)assert.equal(input.refresh,true)
   return {state:'connected',recent:[],totals:{runs:4}}
 })
 await page.setContent('<style>html,body,#app{margin:0;height:100%}</style><div id="app"></div>')
 await page.addScriptTag({content:outputFiles[0].text})
 const shelf=page.locator('.rw-recent')
 await shelf.getByText('DSH 服务未就绪',{exact:true}).waitFor()
 await shelf.getByText('服务器未连接',{exact:true}).waitFor()
 await shelf.locator('summary').click()
 await shelf.getByRole('button',{name:'重新连接',exact:true}).click()
 await shelf.getByText('服务器已连接',{exact:true}).waitFor()
 assert.equal(historyCalls,3)
 assert.equal(calls.model,0)
 await shelf.locator('summary').click()
 console.log('PASS delayed desktop mount, bounded archive-only retry and manual reconnection')
 await page.getByRole('button',{name:'查试剂',exact:true}).click()
 const box=page.getByLabel('查找试剂',{exact:true})
 await box.fill('赛默飞23225')
 await page.getByRole('button',{name:'联网核对 · 0 token',exact:true}).click()
 const panel=page.locator('.rl-check .rl-market')
 const retry=page.getByRole('button',{name:'只补查缺项 · 0 token'})
 await retry.waitFor()
 assert.match(await panel.innerText(),/页面访问超时/)
 assert.match(await panel.innerText(),/未参与本轮比价/)
 assert.doesNotMatch(await panel.innerText(),/2 家可比|价差/)
 assert.deepEqual(calls,{official:1,merchant:3,paper:1,model:0})
 await page.setViewportSize({width:390,height:844})
 assert(await page.locator('.rl').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 merchantDown=false
 await retry.click()
 await panel.getByText('价差 ¥81',{exact:false}).first().waitFor()
 assert.equal(await retry.count(),0)
 assert.equal((await panel.innerText()).match(/复用上次核对/g)?.length,3)
 assert.deepEqual(calls,{official:1,merchant:4,paper:1,model:0})
 assert.deepEqual(errors,[])
 console.log('PASS partial supplier failure and targeted retry, merchant +1, official +0, papers +0, model +0')
}finally{await browser.close()}
