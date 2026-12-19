import {descriptors,serviceKey,protocol} from './wire.js'
export function registerFast(ctx,makeRunner,archive){
  if(!ctx.inject)return
  // Public sources and the private archive do not depend on an LLM provider.
  let modelServices
  ctx.inject(['agentDefaultModel','llm'],selected=>{
    modelServices=selected
    return ()=>{if(modelServices===selected)modelServices=undefined}
  })
  ctx.inject(['typert'],host=>{
    const runner=makeRunner({
      agentDefaultModel:{currentSelection:()=>modelServices?.agentDefaultModel.currentSelection()||{}},
      get llm(){return modelServices?.llm}
    })
    const service={
      async run(payload,signal){
        try{
          signal?.throwIfAborted()
          const request=JSON.parse(payload)
          if(request?.op==='status')return JSON.stringify({ok:true,value:{ready:true,protocol,state:await archive?.health?.()||'disabled'}})
          const value=await runner(request,signal)
          return JSON.stringify({ok:true,value})
        }catch(error){
          signal?.throwIfAborted()
          return JSON.stringify({ok:false,error:error?.userMessage||'本次请求未能完成。请检查连接和当前模型配置。'})
        }
      }
    }
    service.typertRemote=Object.freeze({service,serviceKey,namespace:serviceKey})
    host.provide(serviceKey,service)
    host.typert.register({package:'dsh-reagentlens',face:'host',schemas:[],invocations:descriptors,model:{services:[],events:[],objects:[]}})
  })
}
