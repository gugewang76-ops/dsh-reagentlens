import {clientBridge} from './bridge.js'
import React from 'react'
import {Panel,Icon,init,SheetRow} from './panel.jsx'
import {materialQuery} from './core.js'
import {collectCards} from './cards.js'
const id='reagentlens'
export const inject=['slots','locale','layout','uiWorkspace','uiConversation','sessions','remote']
export function apply(ctx){
  const session={current:init()}
  const bridge=clientBridge(ctx)
  const rpc=bridge.rpc
  ctx.effect(()=>()=>bridge.dispose(),'reagentlens: dispose DSH client service')
  function ConnectionIcon({size=20}){
    const status=React.useSyncExternalStore(bridge.subscribe,bridge.snapshot,bridge.snapshot)
    const color=status==='服务器已连接'?'#0aa881':status.startsWith('DSH 已连接')?'#438cf5':'#e09632'
    return <span role="img" aria-label={status} title={status} style={{display:'inline-flex',position:'relative',flexShrink:0}}>
      <Icon size={size}/><i aria-hidden="true" style={{position:'absolute',top:0,right:-1,width:5,height:5,borderRadius:5,background:color}}/>
    </span>
  }
  ctx.effect(()=>ctx.locale.register(id,{zh:{panel:'试剂仓库'},en:{panel:'Reagent Warehouse'}}),'reagentlens: locale')
  const t=ctx.locale.bind(id)
  const open=(name,role,mode)=>{
    if(mode==='antibody'){
      session.current={...session.current,tab:4,abQuery:name,abSelected:'',abFilters:{},abHistory:true}
      ctx.layout.selectPanel(id)
      return
    }
    session.current={...session.current,tab:0,marketAction:mode==='history'?'history':'',query:mode==='history'?name:materialQuery(name),role:materialQuery(name)===name?role:name+' · '+role,selected:'',kind:'',region:'',app:''}
    ctx.layout.selectPanel(id)
  }
  const compose=prompt=>ctx.uiWorkspace.startSession(undefined,{prompt,whenDraftExists:'append'})
  ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:id,locale:id},()=> <Panel session={session} compose={compose} rpc={rpc}/>))
  ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id,order:15,locale:id,label:()=>t('panel')},ConnectionIcon))
  ctx.slots.inject('conversation.chat.turnTail',()=>ctx.slots.register({
    name:'conversation.chat.turnTail',id:'reagentlens-materials',locale:id,order:20,
    inject(sessionId){
      const binding=ctx.sessions.binding(sessionId)
      const chat=binding&&ctx.uiConversation.binding(binding).target('chat')
      const empty=Object.freeze([])
      const absent={getSnapshot:()=>empty,subscribe:()=>()=>{}}
      return {keyedHooks:{reagentCalls:turn=>chat?.getSnapshot()?.nodes?.turnDataSource?.(Number(turn),'tool-call')??absent}}
    }
  },({turn,seq,useReagentCalls})=>{
    const calls=useReagentCalls(String(turn.turn))
    const blocks=collectCards(calls,turn.end?.seq??seq)
    if(!blocks.length)return null
    return blocks.map(block=><SheetRow key={block.seq} block={block} onPick={open}/>)
  }))
}
