// Host only. The DSH client receives one matched identity or a short choice
// list, never a copy of the full HGNC table or its aliases.
import index from './ab-genes.json' with {type:'json'}
import {goodText} from './warehouse-data.js'

const compact=v=>v.toUpperCase().replace(/[ _-]/g,'')
let prepared
function prepare(){
  if(prepared)return prepared
  const official=new Map(),synonyms=new Map(),ambiguous=new Map(index.ambiguous.map(([k,...genes])=>[k,genes]))
  const add=(map,k,row)=>{
    if(!k)return
    if(map.has(k)&&map.get(k)!==row)map.set(k,null)
    else map.set(k,row)
  }
  for(const row of index.genes){
    const [gene,id,acc,ens]=row
    add(official,'HGNC:'+id,row)
    add(official,gene.toUpperCase(),row)
    add(official,acc,row)
    add(official,ens,row)
    add(synonyms,compact(gene),row)
    for(let i=4;i<row.length;i++)add(synonyms,compact(row[i]),row)
  }
  prepared={official,synonyms,ambiguous}
  return prepared
}

export function humanIdentity(term){
  if(typeof term!=='string'||!(/^[A-Za-z0-9][A-Za-z0-9 ._-]{1,36}$/.test(term)||/^HGNC:[1-9]\d{0,6}$/i.test(term))||!goodText(term))return
  const {official,synonyms,ambiguous}=prepare()
  const exact=term.toUpperCase(),key=compact(term)
  const row=official.has(exact)?official.get(exact):synonyms.get(key)
  if(!row){
    const options=ambiguous.get(key)?.filter(g=>goodText(g))
    if(options?.length>1)return {choices:options.slice(0,12),choiceCount:options.length}
    return
  }
  const [gene,hgnc,acc,,...aliases]=row
  if(!goodText(gene))return
  // Prefer distinctive aliases when matching product titles. A short code
  // alone must not cause unrelated release pages to match a broad query.
  const specific=aliases.filter(a=>{
    const v=compact(a)
    return !/^(?:ANTI|HUMAN|MOUSE|RABBIT|GOAT|SHEEP|RAT|CLONE|SERUM|HEAVY|LIGHT|POLY|TOTAL|GAMMA|BETA|ALPHA|MONO|FLAG|IGG[0-9]?|IMMUNE|GROUP|WESTERN|BLOT|FLOW|CELL|CELLS|PROTEIN|RECEPTOR|RECOMBINANT|ANTIBODY|MONOCLONAL|POLYCLONAL|SAMPLE|CORE|CHIP|ELISA|PHOSPHO)$/.test(v)&&
      (v.length>=4&&/[0-9]/.test(v)||v.length>=5||v===key&&v.length>=3)&&goodText(a)
  })
  specific.sort((a,b)=>Number(compact(b)===key)-Number(compact(a)===key))
  return {gene,hgnc,acc:acc||undefined,synonyms:specific.slice(0,12),release:index.date}
}
