import { normalizeProfile,cardLimit } from './antibodies.js'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync, readFileSync, readdirSync, lstatSync, renameSync, writeFileSync, unlinkSync } from 'node:fs'
import { batchData, publicTerm, safeRow, safeLead, moneyOK, validDate, rowsLimit, linksLimit, fold } from './warehouse-data.js'

const alias=/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,62}$/
const remote='exec node --no-warnings apps/生物插件/dsh-reagentlens/server/warehouse.mjs'
const filename=/^run-[a-f0-9-]{36}\.json$/
const plainFile=(path,n)=>{const v=lstatSync(path);if(!v.isFile()||v.size>n)throw Error('Invalid file');return JSON.parse(readFileSync(path,'utf8'))}
function configured(dir){
  try{
    if(!lstatSync(dir).isDirectory())return
    const c=plainFile(join(dir,'connection.json'),2048)
    if(c?.enabled===true&&typeof c.sshHost==='string'&&alias.test(c.sshHost))return c.sshHost
  }catch{}
}
// An SSH alias is local opt-in configuration. The remote program is constant.
// All user terms, IDs, and product data travel on stdin only, never in argv.
export function openTransport(host){
  if(!alias.test(host))throw Error('invalid SSH host alias')
  const exe=process.platform==='win32'?join(process.env.SystemRoot||'C:\\Windows','System32','OpenSSH','ssh.exe'):'/usr/bin/ssh'
  let conn,seq=0
  const close=()=>conn?.finish()
  function start(){
    const pending=new Map()
    const child=spawn(exe,['-T','-a','-x','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ClearAllForwardings=yes',
      '-o','PermitLocalCommand=no','-o','ConnectTimeout=12','-o','ServerAliveInterval=22','-o','ServerAliveCountMax=1',host,remote],
      {stdio:['pipe','pipe','ignore'],shell:false,windowsHide:true})
    let buffer='',timer,over=false,ready=false
    const reset=()=>{
      clearTimeout(timer)
      if(!pending.size&&!over){timer=setTimeout(finish,90000);timer.unref?.()}
    }
    function finish(){
      if(over)return
      over=true
      if(conn?.child===child)conn=null
      clearTimeout(timer)
      child.stdin.destroy()
      for(const entry of pending.values())entry.fail()
      pending.clear()
      if(!child.killed)child.kill()
    }
    child.stdin.on('error',finish)
    child.stdout.setEncoding('utf8')
    child.stdout.on('error',finish)
    child.stdout.on('data',chunk=>{
      if(over)return
      buffer+=chunk
      let i
      while((i=buffer.indexOf('\n'))>=0){
        let r
        try{r=JSON.parse(buffer.slice(0,i))}catch{return finish()}
        buffer=buffer.slice(i+1)
        const entry=pending.get(r.seq)
        if(entry){ready=true;pending.delete(r.seq);if(r.ok)entry.done(r.value);else entry.fail()}
      }
      if(buffer.length>560000)finish()
      reset()
    })
    child.once('error',finish)
    child.once('close',finish)
    return {child,finish,ask(action,payload){
      return new Promise((resolve,reject)=>{
        const n=++seq,msg=JSON.stringify({seq:n,action,payload})+'\n'
        if(over||pending.size>=16||msg.length>480000)return reject(Error('transport busy'))
        // Cold SSH includes login and the remote Node/SQLite startup. A slow
        // first response should not take the already-open panel offline.
        const limit=setTimeout(finish,ready?10000:18500)
        pending.set(n,{done:value=>{clearTimeout(limit);resolve(value)},fail:()=>{clearTimeout(limit);reject(Error('collection unavailable'))}})
        reset()
        child.stdin.write(msg,'utf8',err=>{if(err)finish()})
      })
    }}
  }
  return {call(action,payload){conn??=start();return conn.ask(action,payload)},close}
}
const select=(a,n,fn)=>(Array.isArray(a)?a.slice(0,n):[]).map(fn).filter(Boolean)
const viewed=r=>{
  const row=safeRow(r)
  if(!row)return
  const history=select(r.history,6,x=>validDate(x?.date)&&moneyOK(x.price)?{date:x.date,price:x.price}:null)
  return {...row,history,lastState:['listed','unread','verified'].includes(r.lastState)?r.lastState:row.state}
}
const archivePayload=x=>({...batchData(x),...(x.mode==='antibody'?{cards:select(x.cards,cardLimit,normalizeProfile)}:{})})
const readRecent=value=>select(value?.recent,8,r=>{
  try{
    if(!validDate(r?.stamp))return
    return {query:publicTerm(r.query),mode:r.mode==='antibody'?'antibody':'open',stamp:r.stamp,count:Number(r.count)||0,priced:Number(r.priced)||0}
  }catch{}
})
export function createArchive({dir=join(homedir(),'.dsh','reagent-warehouse'),transport,now=()=>new Date().toISOString()}={}){
  const host=transport?undefined:configured(dir)
  const wire=transport||(host?openTransport(host):null)
  const pending=join(dir,'pending')
  let retryAt=0,flush
  const list=()=>{try{return readdirSync(pending).filter(f=>filename.test(f)).sort()}catch{return []}}
  const state=s=>({state:s,pending:wire?list().length:0})
  const get=async(action,payload)=>{
    if(!wire||Date.now()<retryAt)throw Error('offline')
    try{const value=await wire.call(action,payload);retryAt=0;return value}
    catch{retryAt=Date.now()+12000;throw Error('offline')}
  }
  const upload=async(data,path)=>{
    const r=await get('save',data)
    if(r?.id!==data.id||r.query!==data.query||r.stamp!==data.stamp||Number(r.count)<0)throw Error('unconfirmed')
    if(path)try{unlinkSync(path)}catch{}
    return {stamp:r.stamp,count:r.count,priced:r.priced}
  }
  const replay=async()=>{
    for(const f of list().slice(0,24)){
      const path=join(pending,f)
      try{
        const x=plainFile(path,1850000)
        if(!validDate(x?.stamp)||'run-'+x.id+'.json'!==f)continue
        await upload({id:x.id,stamp:x.stamp,...archivePayload(x)},path)
      }catch{if(retryAt>Date.now())break}
    }
  }
  const sync=async()=>{
    if(!wire)return
    if(!flush)flush=replay().finally(()=>{flush=null})
    return flush
  }
  return {
    enabled:!!wire,close:()=>wire?.close?.(),
    async health(){
      if(!wire)return 'disabled'
      try{
        const status=await get('health',{})
        return status?.ok===true?'connected':'offline'
      }catch{return 'offline'}
    },
    async recent(refresh=false){
      if(!wire)return {...state('disabled'),recent:[]}
      try{
        if(refresh===true)retryAt=0
        await sync()
        const v=await get('recent',{})
        return {...state('connected'),recent:readRecent(v),totals:{antibodies:Number(v.totals?.antibodies)||0,runs:Number(v.totals?.runs)||0,products:Number(v.totals?.products)||0,observations:Number(v.totals?.observations)||0}}
      }catch{return {...state('offline'),recent:[]}}
    },
    async profiles(input){
      const query=publicTerm(input),empty={query,cards:[]}
      if(!wire)return {...empty,...state('disabled')}
      try{
        await sync()
        const v=await get('profiles',{query})
        if(fold(v?.query)!==fold(query))throw Error()
        return {query,...state('connected'),stamp:validDate(v.stamp)?v.stamp:undefined,cards:select(v.cards,cardLimit,normalizeProfile)}
      }catch{return {...empty,...state('offline')}}
    },
    async lookup(input){
      const query=publicTerm(input),empty={query,rows:[],links:[]}
      if(!wire)return {...empty,...state('disabled')}
      try{
        await sync()
        const v=await get('lookup',{query})
        if(fold(v?.query)!==fold(query))throw Error()
        return {query,...state('connected'),stamp:validDate(v.stamp)?v.stamp:undefined,direct:validDate(v.direct)?v.direct:undefined,expanded:validDate(v.expanded)?v.expanded:undefined,rows:select(v.rows,rowsLimit,viewed),links:select(v.links,linksLimit,safeLead)}
      }catch{return {...empty,...state('offline')}}
    },
    async save(input){
      if(!wire)return state('disabled')
      const data={...archivePayload(input),id:randomUUID(),stamp:now()}
      let path
      try{
        mkdirSync(pending,{recursive:true,mode:0o700})
        if(!lstatSync(pending).isDirectory())throw Error()
        const file=join(pending,'run-'+data.id+'.json')
        writeFileSync(file+'.part',JSON.stringify(data),{mode:0o600,flag:'wx'})
        renameSync(file+'.part',file)
        path=file
      }catch{}
      try{
        const receipt=await upload(data,path)
        return {...state('saved'),...receipt}
      }catch{return state(path?'pending':'unsaved')}
    }
  }
}
