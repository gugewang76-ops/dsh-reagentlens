import {bounded,fold,publicTerm,publicLink,goodText,privateOrRisk,validDate,brandName} from './warehouse-data.js'
import {normalizeStore,vendorImage} from './ab-evidence.js'
import {providerDetails} from './ab-providers.js'
const aliases={
  CDH2:['N-Cadherin','N钙黏蛋白','N钙粘蛋白'],IL6:['IL-6','Interleukin-6','白细胞介素6','白介素6'],IL10:['IL-10','Interleukin-10','白细胞介素10','白介素10'],
  IL1B:['IL-1β','IL-1 beta','白细胞介素1β','白介素1β'],INS:['Insulin','胰岛素'],TGFB1:['TGF-β1','TGF beta 1','转化生长因子β1'],HGF:['肝细胞生长因子'],
  PCNA:['增殖细胞核抗原'],MMP2:['MMP-2','基质金属蛋白酶2'],MMP9:['MMP-9','基质金属蛋白酶9'],SOD1:['Cu/Zn SOD','超氧化物歧化酶1'],SOD2:['MnSOD','超氧化物歧化酶2'],
  FGF2:['bFGF','碱性成纤维细胞生长因子'],EPO:['Erythropoietin','促红细胞生成素'],GCG:['Glucagon','胰高血糖素'],INSR:['胰岛素受体'],LEP:['Leptin','瘦素'],GHR:['生长激素受体'],
  SOX2:['SOX-2','SRY-box transcription factor 2'],POU5F1:['OCT4','OCT-4','Oct3/4'],HIF1A:['HIF-1α','HIF1-alpha','缺氧诱导因子1α'],
  TJP1:['ZO-1','ZO1'],DCX:['Doublecortin','双皮质素'],HNRNPA1:['hnRNP A1'],HSPA5:['BiP','GRP78'],CDKN1A:['p21','CIP1'],CDKN2A:['p16','INK4A'],
  BAX:['BCL2 associated X'],MAPT:['Tau','Tau蛋白'],SNCA:['α-synuclein','alpha synuclein','α突触核蛋白'],CASP3:['Caspase-3','Caspase3'],
  TUBB4B:['TUBB2C'],RPLP0:['36B4'],SLC2A1:['GLUT1','葡萄糖转运蛋白1'],COL1A1:['Collagen I alpha 1','I型胶原α1'],YAP1:['YAP'],
  NEFL:['NF-L','Neurofilament L'],PARK7:['DJ-1'],KDR:['VEGFR2','VEGFR-2'],VEGFA:['VEGF-A','血管内皮生长因子A'],PDGFRB:['PDGFR-β','PDGFR beta'],PRKN:['Parkin','PARK2','Parkin protein'],
  PPARG:['PPARγ','PPAR gamma'],APOE:['载脂蛋白E','Apolipoprotein E'],HSP90AB1:['HSP90 beta'],HSP90B1:['GRP94'],GJA1:['Connexin 43','Cx43'],
  MYC:['c-Myc'],BIRC5:['Survivin'],LMNB1:['Lamin B1'],ITGAM:['CD11b'],ITGAX:['CD11c'],KRT18:['CK18','Cytokeratin 18','角蛋白18'],
  KRT8:['CK8','Cytokeratin 8'],KRT19:['CK19','Cytokeratin 19'],KRT14:['CK14','Cytokeratin 14'],KRT5:['CK5','Cytokeratin 5'],PAX8:['PAX-8'],NFE2L2:['NRF2'],
  SLC17A7:['VGLUT1'],SLC17A6:['VGLUT2'],DLG4:['PSD95','PSD-95'],HMOX1:['HO-1','血红素加氧酶1'],TLN1:['Talin 1'],GSK3B:['GSK3β','GSK-3 beta'],
  GAP43:['GAP-43'],GAPDH:['GAPD','甘油醛3磷酸脱氢酶'],ACTB:['β-actin','beta actin','β肌动蛋白','betaactin','肌动蛋白'],
  TUBA1A:['α-tubulin','alpha tubulin','α微管蛋白','微管蛋白'],TUBB:['β-tubulin','beta tubulin'],
  MKI67:['Ki-67','Ki67','增殖标志物'],TP53:['P53','肿瘤蛋白p53'],CDH1:['e-cadherin','上皮钙黏蛋白','E钙黏蛋白','E钙粘蛋白'],
  MAPK1:['ERK2'],EGFR:['ErbB1','表皮生长因子受体'],ERBB2:['HER2','HER-2','Neu','人表皮生长因子受体2'],VIM:['Vimentin','波形蛋白'],
  LMNA:['Lamin A/C'],PECAM1:['CD31'],TUBB3:['βIII Tubulin','beta III tubulin'],PTPRC:['CD45'],
  FN1:['Fibronectin','纤连蛋白'],NES:['Nestin','巢蛋白'],CD274:['PD-L1','PDL1'],PDCD1:['PD-1','PD1'],
  HSP90AA1:['HSP90 alpha'],ACTA2:['α-SMA','alpha sma'],RBFOX3:['NeuN'],SYP:['Synaptophysin','突触素'],
  SQSTM1:['p62'],MAP1LC3B:['LC3B'],BCL2:['Bcl-2'],ALB:['Albumin','白蛋白'],MPO:['髓过氧化物酶'],
  CTNNB1:['beta-catenin','β-Catenin'],GFAP:['胶质纤维酸性蛋白'],AIF1:['IBA1'],PAX6:['PAX-6']
}
export const abKey=r=>[r.brand,r.sku,r.gene].join(' / ')
export const displayTarget=g=>({ACTB:'β-Actin',MKI67:'Ki-67',TUBA1A:'α-Tubulin',VIM:'Vimentin',CDH1:'E-Cadherin',TP53:'p53',ERBB2:'HER2',PECAM1:'CD31',MAPK1:'ERK2',CD274:'PD-L1',CTNNB1:'β-Catenin'}[g]||g)
export const targetNames=gene=>[gene,...(Object.hasOwn(aliases,gene)?aliases[gene]:[])]
export const foldGene=s=>fold(s).replace(/β/g,'beta').replace(/α/g,'alpha').replace(/[\s_-]/g,'')
export function abTerm(q){
  const raw=publicTerm(q)
  const key=raw.replace(/^(?:anti[- ]|RRID:\s*|靶点[ ：:]|抗(?:人|小鼠|大鼠)?(?=[^ ]+\s*抗体$)|#)/i,'').replace(/(?:[一二]抗|抗体|antibod(?:y|ies))$/i,'').trim()||raw
  const token=foldGene(key)
  for(const [g,list] of Object.entries(aliases))if(foldGene(g)===token||list.some(x=>foldGene(x)===token))return g
  return key
}
export function abSearch(cards,input=''){
  const q=bounded(input,126)
  if(!q)return cards
  let term
  try{term=abTerm(q)}catch{return []}
  const f=fold(term),code=foldGene(term)
  const exact=cards.filter(x=>[x.sku,x.id,x.rrid,x.clone,x.gene].some(t=>t&&fold(t)===f)||fold(x.brand+' '+x.sku)===f)
  if(exact.length)return exact
  return cards.filter(x=>{
    const fields=[x.gene,displayTarget(x.gene),x.id,x.sku,x.brand,x.providerType==='nci'&&x.seller?'DSHB':'',x.clone,x.rrid,x.name,...targetNames(x.gene)].filter(Boolean)
    if(fields.some(y=>fold(y)===f||foldGene(y)===code))return true
    const parts=f.split(/\s+/)
    if(parts.length>1)return parts.every(y=>fields.some(t=>fold(t)===y||fold(t).includes(y))||fold(x.brand)===fold(brandName(y)))
    if(/\d/.test(f))return false
    return fields.some(t=>fold(t).includes(f))||fold(x.brand)===fold(brandName(term))
  })
}
export function applicationMatches(value,app){
  if(!app)return true
  const candidates=String(value||'').toUpperCase().split(/[ ,/]+/).filter(Boolean)
  const term=app.toUpperCase()
  if(['ICC','IF'].includes(term))return candidates.some(k=>['IF','ICC','ICC-IF'].includes(k))
  return candidates.includes(term)
}
export function citedCount(r,app){
  return r.papers.filter(p=>['atlas','reviewed','vendor'].includes(p.kind)&&applicationMatches(p.app,app)).length
}
export function applicationList(r){
  const names=new Set(r.apps.map(k=>k==='IF'?'ICC':k))
  for(const p of r.papers){
    if(!['atlas','reviewed','vendor'].includes(p.kind)||!p.app)continue
    for(const key of Object.keys(appLabels))if(key!=='IF'&&applicationMatches(p.app,key))names.add(key)
  }
  return [...names]
}
export const imageFits=(img,app,grade)=>applicationMatches(img.app,app)&&(!grade||img.grade===grade)
export function abProduct(q,profiles){
  const term=abTerm(q)
  const t=fold(term)
  const exact=profiles.filter(c=>[c.id,c.rrid,c.sku,c.clone,c.brand+' '+c.sku].filter(Boolean).some(x=>fold(x)===t))
  if(exact.length===1&&fold(exact[0].gene)!==t){
    const c=exact[0]
    try{return publicTerm(c.brand+' '+c.sku)}catch{}
  }
  if(/^AB_\d{3,10}$/i.test(term))return ''
  return publicTerm(q)
}
export const appLabels={ICC:'IF / ICC',IHC:'IHC',WB:'WB',IP:'IP',FC:'流式',ELISA:'ELISA',ChIP:'ChIP',IF:'IF',CoIP:'Co-IP'}
export const speciesLabels={Human:'人',Mouse:'小鼠',Rat:'大鼠',Rabbit:'兔',Goat:'山羊',Chicken:'鸡',Sheep:'绵羊',Pig:'猪',Monkey:'猴',Bovine:'牛',Dog:'犬',GuineaPig:'豚鼠',Hamster:'仓鼠',Zebrafish:'斑马鱼',Donkey:'驴',Other:'其他'}
export const grading={Enhanced:'增强验证',Supported:'有支持证据',Approved:'通过评估',Uncertain:'证据不确定',NotSupported:'未获支持'}
export const clonality={pAb:'多克隆',mAb:'单克隆',msAb:'单特异性',rAb:'重组单抗',rmAb:'重组单抗'}
export const atlasLink=(gene,ens)=>'https://www.proteinatlas.org/'+ens+'-'+gene+'/summary/antibody'
export const abSKU=r=>r.brand+' '+r.sku
export const skuUrl=pmid=>'https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/'
export const articleUrl=id=>'https://pmc.ncbi.nlm.nih.gov/articles/'+id+'/'
export const cardLimit=44
export function withinPayload(rows,limit=420000){
  let left=limit
  const out=[]
  for(const r of rows.slice(0,cardLimit)){
    const cost=JSON.stringify(r).length+1
    if(cost>left)continue
    left-=cost;out.push(r)
  }
  return out
}
export function atlasImage(url,id,app){
  if(typeof url!=='string'||!url||url.length>200||!/^((HPA|CAB)\d{6})$/.test(id))return ''
  const n=String(Number(id.slice(3)))
  if(app==='WB'){
    return new RegExp('^https://www\\.proteinatlas\\.org/images_wb(?:_[a-z0-9]+)?/'+n+'(?:[a-z]+)?(?:_medium)?\\.(?:jpg|png)$').test(url)?url:''
  }
  if(!['ICC','IHC'].includes(app))return ''
  const m=/^https:\/\/images\.proteinatlas\.org\/(\d+)\/([a-zA-Z0-9_-]+)\.jpg$/.exec(url)
  if(!m||m[1]!==n||!m[2].includes('selected'))return ''
  if(m[2].startsWith('if_')&&app!=='ICC'||m[2].startsWith('ihc_')&&app!=='IHC')return ''
  return url
}
export function safePaper(p){
  const pmid=typeof p?.pmid==='string'&&/^[1-9]\d{3,9}$/.test(p.pmid)?p.pmid:''
  const pmcid=typeof p?.pmcid==='string'&&/^PMC[1-9]\d{2,10}$/.test(p.pmcid)?p.pmcid:''
  const title=bounded(p?.title,245).replaceAll('â€‘','‑').replaceAll('â€“','–')
  if(!(pmid||pmcid)||!title||privateOrRisk(title)||/[<>@]|ignore (previous|all)|https?:/i.test(title))return
  const journal=bounded(p.journal,80)
  const year=/^(?:19|20)\d\d$/.test(String(p.year))?String(p.year):''
  const app=bounded(p.app,30)
  const kind=['atlas','reviewed','vendor','nearby','candidate'].includes(p.kind)?p.kind:'candidate'
  return {title,year,journal:goodText(journal)?journal:'',app:/^[a-z0-9 ,/-]{1,30}$/i.test(app)?app:'',kind,pmid,pmcid,
    ...(Number.isSafeInteger(p.offset)&&p.offset>=0?{offset:p.offset}:{}),url:pmcid?articleUrl(pmcid):skuUrl(pmid)}
}
export const profileKey=x=>[fold(x.brand),fold(x.sku),x.gene||x.rrid].join('|')
// Identity updates and publication checks have different clocks. A recent
// bibliography lookup must never undo an identity correction or a new image.
export function mergeProfiles(rows) {
  const byId=new Map()
  for(const r of rows){
    const key=profileKey(r),old=byId.get(key)
    if(!old){byId.set(key,r);continue}
    const current=old.date>r.date?old:r
    const other=current===r?old:r
    const sameColumn=current.id&&current.id===other.id&&current.ens===other.ens
    const keepID=sameColumn&&!current.rrid&&other.rrid&&other.rridVersion===24
    const confirmed=keepID?{rrid:other.rrid,rridVersion:24}:{}
    const refs=(old.index?.date||'')>(r.index?.date||'')?old:r
    const papers=current.papers.filter(p=>p.kind==='atlas'||p.kind==='reviewed')
    const supplemental=sameColumn?other.papers.filter(p=>p.kind==='reviewed'):[]
    const candidates=(refs.index?refs.papers:[...r.papers,...old.papers]).filter(p=>p.kind==='candidate'||p.kind==='nearby')
    for(const p of [...supplemental,...candidates]){
      if(papers.some(t=>p.pmid&&t.pmid===p.pmid||p.pmcid&&t.pmcid===p.pmcid||fold(t.title)===fold(p.title)))continue
      if(papers.length===14)break
      papers.push(p)
    }
    if(!current.store&&!other.store){byId.set(key,{...current,...confirmed,papers,index:refs.index});continue}
    const entry=(r.store?.attempted||'')>=(old.store?.attempted||'')?r:old
    const base=current.id?current:other.id?other:current
    const conflict=!!(current.rrid&&other.rrid&&current.rrid!==other.rrid)
    if(conflict){
      byId.set(key,{...base,note:'来源的 RRID 不一致，已隔离冲突的图片和报价，请到原厂核对。'})
      continue
    }
    const atlas=base.id?base.images.filter(x=>!x.vendor):[]
    const official=entry.images.filter(x=>x.vendor)
    const merged=[]
    for(const p of [...base.papers.filter(p=>p.kind==='atlas'),...[...current.papers,...other.papers].filter(p=>p.kind==='reviewed'),...entry.papers.filter(p=>p.kind==='vendor'),...candidates]){
      if(merged.some(t=>p.pmid&&t.pmid===p.pmid||p.pmcid&&t.pmcid===p.pmcid||fold(t.title)===fold(p.title)))continue
      if(merged.length===14)break
      merged.push(p)
    }
    const detail={...base,...confirmed,rrid:base.rrid||entry.rrid||other.rrid,store:entry.store,seller:entry.store.merchant?base.seller||'':entry.store.page,
      papers:merged,index:refs.index,images:[...official,...atlas],date:base.id?base.date:current.date,
      apps:[...new Set([...base.apps,...entry.apps])],species:[...new Set([...base.species,...entry.species])]}
    for(const k of ['host','clone','clonality','isotype','conjugate'])detail[k]=entry[k]||base[k]||other[k]
    const caution=[current,other].find(x=>/冲突|注册库靶点字段另写/.test(x.note||''))
    if(!base.id&&caution)detail.note=caution.note
    byId.set(key,detail)
  }
  return [...byId.values()]
}
export function normalizeProfile(row){
  if(!row||!validDate(row.date))return
  const field=(s,n)=>{const t=bounded(s,n);return goodText(t)?t:''}
  const gene=field(row.gene,38),sku=field(row.sku,65),brand=field(row.brand,74).replace(/^Cell Signaling Technology, Inc\.?$/,'Cell Signaling Technology').replace(/^Abcam \(Formerly Epitomics\)$/,'Abcam')
  const rridOnly=row.gene===''&&/^AB_[1-9]\d{2,9}$/.test(row.rrid)&&row.source==='https://www.antibodyregistry.org/'+row.rrid&&!row.id&&!row.ens
  if(!rridOnly&&!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,37}$/.test(gene)||!sku||!brand||!/[a-z0-9]/i.test(sku))return
  const id=/^(?:HPA|CAB)\d{6}$/.test(row.id)?row.id:'',ens=/^ENSG\d{11}$/.test(row.ens)?row.ens:''
  const atlas=!!(id&&ens)
  if((id||ens)&&!atlas||id.startsWith('HPA')&&sku!==id)return
  const store=normalizeStore(row.store,brand,sku)
  const source=atlas?atlasLink(gene,ens):store?.page||publicLink(row.source)
  if(!source)return
  const apps=[...new Set((Array.isArray(row.apps)?row.apps:[]).filter(v=>Object.hasOwn(appLabels,v)))]
  const species=[...new Set((Array.isArray(row.species)?row.species:[]).filter(v=>Object.hasOwn(speciesLabels,v)))]
  const papers=[...new Map((Array.isArray(row.papers)?row.papers:[]).slice(0,14).map(safePaper).filter(p=>p&&(p.kind!=='vendor'||store&&!store.merchant)).map(p=>[p.pmid||p.pmcid,p])).values()]
  const input=(Array.isArray(row.images)?row.images:[]).slice(0,12)
  const native=store&&!store.merchant?input.flatMap(img=>{
    if(!img?.vendor||!apps.includes(img.app)&&!(brand==='Cell Signaling Technology'&&img.app===''))return []
    const thumb=vendorImage(img.thumb,brand,sku),url=vendorImage(img.url,brand,sku)
    if(!thumb||!url)return []
    return [{vendor:true,app:img.app,thumb,url,label:field(img.label,96),grade:''}]
  }).slice(0,6):[]
  const images=atlas?input.filter(img=>!img?.vendor).slice(0,5).flatMap(img=>{
    const app=img?.app,thumb=atlasImage(img?.thumb,id,app)
    if(!thumb||!apps.includes(app))return []
    const original=/^https:\/\/images\.proteinatlas\.org\/(?:3995|30069)\/if_selected\.jpg$/.test(img.url)?'':atlasImage(img.url,id,app)
    return [{app,thumb,url:original||thumb,label:field(img.label,130),grade:Object.hasOwn(grading,img.grade)?img.grade:''}]
  }):[]
  const provider=providerDetails(id,ens,gene,brand,sku)
  const currentId=/^AB_\d{3,10}$/.test(row.rrid)?row.rrid:''
  const mismatch=!!(currentId&&provider.rrid&&provider.rrid!==currentId)
  const seller=mismatch?'':store?.merchant?publicLink(provider.seller):store?.page||publicLink(provider.seller??row.seller)
  const rrid=currentId||provider.rrid||''
  const providerFields=provider.type?{providerType:provider.type,providerRef:publicLink(provider.ref)}:{}
  const index=row.index&&validDate(row.index.date)&&Number.isSafeInteger(row.index.hits)&&row.index.hits>=0&&row.index.hits<100000000?{source:row.index.source==='NCBI PMC'?'NCBI PMC':'Europe PMC',hits:row.index.hits,date:row.index.date}:undefined
  const count=atlas&&Number.isSafeInteger(row.count)&&row.count>=papers.filter(p=>p.kind==='atlas').length&&row.count<10000000?row.count:null
  return {id,ens,source,brand,sku,gene,date:row.date,rrid,apps,species,papers,images:[...native,...images],count,seller,index,...providerFields,...(store?{store}:{}),
    ...(atlas&&rrid&&row.rridVersion===24?{rridVersion:24}:{}),
    host:field(row.host,24),clonality:Object.hasOwn(clonality,row.clonality)?row.clonality:'',clone:field(row.clone,48)||field(provider.clone,48),isotype:field(row.isotype,32),conjugate:field(row.conjugate,50),
    name:field(row.name,113)||displayTarget(gene)+' 抗体',note:mismatch?'图谱与分发机构的登记编号不一致，请先复核身份。':field(row.note,135)}
}
