// Synthetic provider for a disposable DSH_HOME only. No external model calls.
import {createServer} from 'node:http'
import {writeFileSync} from 'node:fs'
const folder=process.env.HOST_TEST_DIR
if(!folder || !folder.endsWith(process.cwd().split('/').slice(-2)[0]))throw Error('isolated test only')
let turn=0
const server=createServer(async(req,res)=>{
  const model='deepseek-v4-flash'
  if(req.method==='GET') {
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify({object:'list',data:[{id:model,type:'model',display_name:'Test',object:'model',owned_by:'deepseek',created_at:'2026-01-01T00:00:00Z'}],has_more:false}))
    return
  }
  const chunks=[]
  for await(const chunk of req) chunks.push(chunk)
  const body=JSON.parse(Buffer.concat(chunks).toString())
  let names=(body.tools||[]).map(x=>x.name)
  let matches=names.filter(n=>n?.startsWith('reagent_'))
  console.log('mock request',req.url.split('?')[0],names.length,matches,JSON.stringify(body).includes('reagentlens'))
  if(JSON.stringify(body.system||'').includes('Reagent Warehouse')&&!names.length){
    console.log('One-shot controlled',JSON.stringify(body.messages).length,body.max_tokens,names.length)
    if(body.max_tokens!==4096||body.messages.length!==1||JSON.stringify(body.messages).length>7800)throw Error('Wrong budget')
  }
  const toolName=matches.length?['reagent_lookup','reagent_list','reagent_quotes'][turn++]:undefined
  const useTool=!!toolName
  if(toolName==='reagent_list')console.log('Returned snapshot:',JSON.stringify(body.messages).includes('chinaReceipt'))
  const usage={input_tokens:50,output_tokens:1,cache_creation_input_tokens:0,cache_read_input_tokens:0}
  const text='此处为模拟响应，仅验证单次调用。已生成测试清单。'
  const input=toolName==='reagent_lookup'?{query:'23225',verify:true}:toolName==='reagent_quotes'?{offers:[{name:'测试产品',brand:'示例供应商',sku:'DEMO',size:'1 盒',region:'CN',currency:'CNY',date:'2026-01-01',source:'https://example.org/demo',note:'界面测试，非实际产品'}]}:{title:'对照清单',items:[{name:'P0012S',role:'蛋白定量试剂盒'},{name:'BSA',role:'标准品'}]}
  const block=useTool?{type:'tool_use',id:'toolu_local_'+turn,name:toolName,input:{}}:{type:'text',text:''}
  const message={id:'msg_local_'+Date.now(),type:'message',role:'assistant',model:body.model||model,content:[],stop_reason:null,stop_sequence:null,usage}
  const stop_reason=useTool?'tool_use':'end_turn'
  if(!body.stream){
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify({...message,content:useTool?[{...block,input}]:[{type:'text',text}],stop_reason}))
    return
  }
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'})
  const emit=(type,payload={})=>res.write('event: '+type+'\ndata: '+JSON.stringify({type,...payload})+'\n\n')
  emit('message_start',{message})
  emit('content_block_start',{index:0,content_block:block})
  emit('content_block_delta',{index:0,delta:useTool?{type:'input_json_delta',partial_json:JSON.stringify(input)}:{type:'text_delta',text}})
  emit('content_block_stop',{index:0})
  emit('message_delta',{delta:{stop_reason,stop_sequence:null},usage:{output_tokens:48}})
  emit('message_stop')
  res.end()
})
server.listen(0,'127.0.0.1',()=>writeFileSync(folder+'/provider.url','http://127.0.0.1:'+server.address().port+'/anthropic'))
