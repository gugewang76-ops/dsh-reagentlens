import {build} from 'esbuild'
import {realpath,readFile,writeFile,mkdir} from 'node:fs/promises'
const base = {bundle:true,charset:'utf8',platform:'browser',target:'es2022',loader:{'.css':'text'},define:{'process.env.NODE_ENV':'"production"'}}
await Promise.all(['lib','build'].map(path=>mkdir(path,{recursive:true})))
await build({...base,entryPoints:['src/client.jsx'],minify:true,outfile:'lib/client.js',format:'cjs',external:['react'],
  banner:{js:'window.__ModuleLoader__.load({id:"dsh-reagentlens",factory:require=>{var module={exports:{}};var exports=module.exports;'},
  footer:{js:'return module.exports},meta:()=>({})});'}})
const result = await build({...base,entryPoints:['src/preview.jsx'],format:'iife',minify:true,write:false})
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const legal=(await Promise.all(['react','react-dom','react-dom/node_modules/scheduler'].map(async name=>{
  try{return await readFile('node_modules/'+name+'/LICENSE','utf8')}
  catch{return await readFile((await realpath('node_modules/react-dom'))+'/../scheduler/LICENSE','utf8')}
}))).join('\n')
await writeFile('build/ReagentWarehouse.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>试剂仓库 · Reagent Warehouse 试用</title><style>html,body,#app{margin:0;height:100%}</style><div id="app"></div><script>'+script+'</script><!-- React, React DOM and scheduler\n'+legal+'--></html>')
