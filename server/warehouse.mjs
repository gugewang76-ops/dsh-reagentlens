import { mkdirSync, lstatSync, existsSync, chmodSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { openWarehouse } from './storage.mjs'

process.umask(0o077)
const dir=join(homedir(),'workspace','dsh-reagentlens','warehouse')
const dbFile=join(dir,'warehouse.sqlite')
mkdirSync(dir,{recursive:true,mode:0o700})
if(!lstatSync(dir).isDirectory()||existsSync(dbFile)&&!lstatSync(dbFile).isFile())throw Error('unsafe database location')
chmodSync(dir,0o700)
const store=openWarehouse(dbFile)
chmodSync(dbFile,0o600)
let buf=''
process.stdin.setEncoding('utf8')
try{
  for await(const chunk of process.stdin){
    buf+=chunk
    let i
    while((i=buf.indexOf('\n'))>=0){
      let id=0,result
      const line=buf.slice(0,i)
      buf=buf.slice(i+1)
      try{
        if(line.length>480000)throw Error()
        const input=JSON.parse(line)
        if(!Number.isSafeInteger(input.seq)||input.seq<=0)throw Error()
        id=input.seq
        result={seq:id,ok:true,value:store.dispatch(input.action,input.payload)}
      }catch{result={seq:id,ok:false}}
      process.stdout.write(JSON.stringify(result)+'\n')
    }
    if(buf.length>480000)break
  }
}finally{store.close()}
