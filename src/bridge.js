// DSH desktop and web both expose the public Typert remote API. All client
// requests go through this interface. Only readiness checks are retried here.
import {remoteDefinition,serviceKey,protocol} from './wire.js'
export const reasons={
  mounting:'DSH 正在加载接口',mount:'DSH 未能挂载插件接口',idle:'DSH 后台尚未载入',
  missing:'DSH 尚未注册后台接口',withdrawn:'DSH 正在更换后台版本',binding:'DSH 接口绑定未完成',
  access:'DSH 不允许当前连接调用此接口',transport:'DSH 客户端连接中断',reply:'DSH 后台响应格式异常',
  incompatible:'前台和后台的版本不一致',request:'DSH 后台未完成请求',other:'DSH 未返回可用的结果'
}
const gateway={
  'gateway/invocation-unavailable':'missing','gateway/definition-unavailable':'withdrawn',
  'gateway/binding-invalid':'binding','gateway/receiver-unavailable':'binding',
  'remote-access/denied':'access','remote-connection/owner-required':'access',
  'gateway/connection-unavailable':'transport','gateway/internal':'request'
}
const failure=(kind,detail)=>Object.assign(Error(detail||reasons[kind]+'。可在查询记录中重新连接。'),{kind})
export function clientBridge(ctx){
  let invoke,mountFailed=false,disposed=false,detach,unmount
  const waiters=new Set(),listeners=new Set()
  const ctrl=new AbortController()
  let label=reasons.mounting
  const announce=next=>{
    if(next===label||disposed)return
    label=next
    for(const fn of listeners)fn()
  }
  const update=state=>announce(state==='connected'||state==='saved'?'服务器已连接':
    state==='disabled'?'DSH 已连接，未配置服务器':state==='offline'?'服务器未连接':state==='pending'?'有记录待补传':'DSH 已连接')
  const settle=()=>{for(const done of waiters)done()}
  const wait=signal=>new Promise(resolve=>{
    const done=()=>{clearTimeout(timer);waiters.delete(done);signal?.removeEventListener('abort',done);resolve()}
    const timer=setTimeout(done,4200)
    waiters.add(done)
    signal?.addEventListener('abort',done,{once:true})
  })
  const rpc=async(request,signal)=>{
    signal?.throwIfAborted()
    if(!invoke&&!mountFailed&&!disposed)await wait(signal)
    signal?.throwIfAborted()
    if(!invoke||disposed)throw failure(mountFailed?'mount':'idle')
    let result
    try{result=await invoke(JSON.stringify(request),signal)}
    catch{signal?.throwIfAborted();throw failure('transport')}
    signal?.throwIfAborted()
    if(!result?.ok){
      const code=result?.error?.code
      throw failure(Object.hasOwn(gateway,code)?gateway[code]:'other')
    }
    let res
    try{res=JSON.parse(result.value)}catch{throw failure('reply')}
    if(!res?.ok)throw failure('request',res?.error)
    const value=res.value
    if(request.op==='status'&&(!value?.ready||value.protocol!==protocol))throw failure('incompatible')
    if(request.op==='recent'||request.op==='status')update(value?.state)
    else if(value?.receipt?.state)update(value.receipt.state)
    return value
  }
  let timer,sequence=0
  const probe=async(generation,left)=>{
    if(disposed||generation!==sequence)return
    try{await rpc({op:'status'},ctrl.signal)}
    catch(error){
      if(disposed||generation!==sequence)return
      announce(reasons[error.kind]||reasons.other)
      if(left>0&&error.kind!=='access')timer=setTimeout(()=>probe(generation,left-1),left===2?1200:4100)
    }
  }
  async function mount(){
    try{
      const cleanup=await ctx.remote.$mount(remoteDefinition)
      if(disposed){await cleanup?.();return}
      unmount=cleanup
      // Resolve the namespace only after its install, per DSH client lifecycle.
      detach=ctx.inject(['remote.'+serviceKey],child=>{
        const run=(payload,signal)=>child.remote[serviceKey].run(payload,signal)
        invoke=run
        const generation=++sequence
        settle()
        clearTimeout(timer)
        timer=setTimeout(()=>probe(generation,2),420)
        return ()=>{
          if(invoke===run){
            invoke=undefined;sequence++;clearTimeout(timer)
            announce(reasons.idle)
          }
        }
      })
      if(!invoke)announce(reasons.idle)
    }catch{
      mountFailed=true
      settle()
      announce(reasons.mount)
    }
  }
  const mounted=mount()
  async function dispose(){
    if(disposed)return
    disposed=true;sequence++;clearTimeout(timer);ctrl.abort();settle();listeners.clear()
    await mounted
    await detach?.dispose?.()
    await unmount?.()
  }
  return {rpc,dispose,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},snapshot:()=>label}
}
