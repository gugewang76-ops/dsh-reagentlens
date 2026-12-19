// Functions shared by the conversation tools and the Web panel.
export const keyOf = p => p.brand + ' / ' + p.sku
export const trace = (p, records) => records.filter(r => keyOf(r) === keyOf(p))
export const clean = s => String(s || '').normalize('NFKC').trim()
export const norm = s => clean(s).toLowerCase().replace(/β/g,'beta').replace(/[‐‑–—\s\-_./]/g,'')
const risks = /病原|感染性|毒株|毒力|毒素|病毒|芽孢杆菌|耐药性增强|传染|生物武器|致病|感染模型|病菌|virus|pathogen|virulen|infectious|toxin|anthra[cx]|biosafety level|sars[\s-]?cov|h[1-9]n[1-9]|weaponiz|gain.of.function|免疫逃逸|传染性|基因编辑|转染|转导|CRISPR|lentiviral|transfection|transform bacteria|质粒构建|细菌培养|重组菌|微生物培养|微生物改造|基因递送/i
export const restricted = q => risks.test(clean(q)) || risks.test(norm(q))
export const unavailable = '这个需求超出常规分析试剂选型范围。请联系所在机构的生物安全负责人。'
const synonyms = [
  [/(?:β|beta)[- ]?actin|肌动蛋白|actb/i,'beta actin'],
  [/甘油醛[\s-]?3[\s-]?磷酸脱氢酶|gapdh/i,'gapdh'],
  [/咖啡因|咖啡碱|caffeine/i,'caffeine'],
  [/牛血清白蛋白|bsa/i,'bsa'],
  [/枪头|吸头|pipett?e? tips?/i,'tips'],
  [/总?蛋白定量|bca/i,'bca'],
  [/抑制剂混合物|抑制剂鸡尾酒|inhibitor cocktail/i,'cocktail']
]
export function search(rows, query, kind = '', region = '', application = '') {
  const q = norm(query).replace(/^rrid:/,'')
  if (restricted(query)) return []
  const tokens = clean(query).split(/\s+/).map(norm).filter(Boolean)
  const compound = synonyms.find(([rx]) => rx.test(clean(query)))
  const byId = q && rows.some(p=>norm(p.sku)===q||norm(p.rrid)===q)
  return rows.flatMap(p => {
    if (byId && ![norm(p.sku),norm(p.rrid)].includes(q)) return []
    if (kind && p.kind !== kind || application && !p.applications.includes(application)) return []
    const packs = p.packs.filter(b => !region || region === b.region)
    if (!packs.length) return []
    const words = [p.sku,p.name,p.kind,p.brand,p.rrid,...p.aliases,...p.applications]
    const fields = words.map(norm).filter(Boolean)
    const ids = [norm(p.sku),norm(p.rrid)].filter(Boolean)
    const viaSynonym = compound && (compound[1]==='bca' ? fields.some(s=>s.includes('bca')) : compound[0].test(words.join(' ')))
    const qualified = q.replace(/一抗|抗体|试剂盒|标准品|试剂|蛋白|antibody|assay|kit/g,'')
    const broad = viaSynonym && (qualified.length === 0 ||
      fields.some(w=>w.includes(qualified)) || norm(compound[0].exec(clean(query))[0]) === qualified)
    const score = !q ? 1 : ids.includes(q) ? 10 : fields.includes(q) ? 8 :
      fields.some(w=>w.includes(q)) ? 6 : tokens.length && tokens.every(t=>fields.some(w=>w.includes(t))) ? 5 : broad ? 2 : 0
    return score ? [{item:{...p,packs},score}] : []
  }).sort((a,b)=>b.score-a.score).map(r=>r.item)
}
export function unitCost({price,size,currency}) {
  if (!(price > 0)) return ''
  const m = clean(size).replace(/,/g,'').match(/^(\d+(?:\.\d+)?)\s*(μL|uL|mL|L|μg|ug|mg|kg|g|T|tests?|次|个|支|孔|assays?|reactions?|片)(?:$|\s*[（(])/i)
  if (!m || !(+m[1]>0)) return ''
  const u = m[2].toLowerCase()
  const [f,label] = ({'μl':[.001,'mL'],ul:[.001,'mL'],ml:[1,'mL'],l:[1000,'mL'],kg:[1e6,'mg'],'μg':[.001,'mg'],ug:[.001,'mg'],mg:[1,'mg'],g:[1000,'mg']})[u] ||
    [1,/^(t|tests?|assays?|次)$/i.test(u)?'次':m[2]]
  return currency+' '+Number((price/(+m[1]*f)).toPrecision(4))+' / '+label
}

// Material labels can carry purchase notes or a slash-separated translation.
// Strip only recognised prose or synonyms. Keep concentrations, modifiers,
// species, clone numbers and package codes intact.
export function materialQuery(name){
  const label=clean(name)
  if(restricted(label))return label
  return label.replace(/\s*\((?:如盒内|若盒内|如试剂盒|若试剂盒|可选|备选|试剂盒已含|酶标仪用)[^()]*\)$/i,'')
    .replace(/^Bradford\s*[/、]\s*考马斯亮蓝(法)?/i,'Bradford')
    .replace(/^96\s*孔透明平底微孔板$/,'96孔微孔板')
    .trim()||label
}

// A design suggestion has no article-to-product proof. Only the reviewed
// sources and manual verification of an exact identifier establish that link.
export function materialInfo({name,role},rows){
  const code=clean(name)
  const item=rows.find(p=>norm(p.sku)===norm(code))
  const candidate=Boolean(item||/^(?=.*\d)[a-z0-9][a-z0-9._-]{3,30}$/i.test(code))
  const scope=candidate?'选型候选。货号与论文的对应关系待核。':'清单建议，需核实具体产品。'
  const safeRole=candidate?role.replace(/(?:论文|文献|研究|原文)(?:中|里|曾|已)?(?:明确)?(?:使用了?|采用了?|用的?|选用)?(?:同款|该货号|本货号|此货号|这一货号|相同货号)[^;；。！？\n]*/gu,'该货号的原文依据待核'):role
  return {name,role:safeRole,candidate,scope,product:item?item.brand+' · '+item.name:'',source:item?.url||''}
}
const quote = s => '"'+clean(s).replace(/["\\\u0000-\u001f]/g,' ').slice(0,125)+'"'
// Never pass arbitrary user operators through as search syntax. Make a
// disjunction only for recognised terms, keep other tokens conjunctive.
function keywordQuery(raw){
  const q=clean(raw)
  if(/["\\\u0000-\u001f]|\b(?:OR|AND|NOT)\b/i.test(q))return quote(q)
  const groups=[]
  const aliases=[
    [/\bmicro[\s-]*(?:bca|bicinchoninic acid)\b|微量\s*BCA/ig,['Micro BCA','micro bicinchoninic acid']],
    [/\b(?:BCA|bicinchoninic acid)\b/ig,['BCA','bicinchoninic acid']],
    [/(?:牛血清白蛋白|\bBSA\b)/ig,['BSA','bovine serum albumin']],
    [/考马斯亮蓝(?:法)?|Bradford/ig,['Bradford']],
    [/牛奶|牛乳|乳样|乳品/g,['milk']],
    [/乳糖/g,['lactose']],
    [/干扰/g,['interference']],
    [/蛋白印迹|免疫印迹|\bWB\b/ig,['western blot']],
    [/蛋白(?:质)?(?:定量|浓度)?(?:测定|检测)?/g,['protein']],
    [/咖啡碱|咖啡因/g,['caffeine']],
    [/一?抗体/g,['antibody']]
  ]
  let rest=q
  for(const [pattern,terms] of aliases){
    rest=rest.replace(pattern,()=>{
      groups.push(terms.length===1?quote(terms[0]):'('+terms.map(quote).join(' OR ')+')')
      return ' '
    })
  }
  if(!groups.length&&(!/\s/.test(q)||q.split(/\s+/).length<3))return quote(q)
  rest=rest.replace(/试剂盒|免疫分析用|试剂|标准品/g,' ')
  const tokens=rest.split(/[\s,;、/()]+/).filter(t=>t&&!/^(?:the|for|and|of|assay|kit|法|和|与|及|的|中)$/i.test(t))
  for(const t of tokens)groups.push(quote(t))
  return [...new Set(groups)].join(' AND ')||quote(q)
}
export function manufacturerAliases(brand){
  const b=clean(brand)
  if(/^(thermo (fisher( scientific)?|scientific)|pierce|invitrogen|赛默飞)$/i.test(b))
    return ['Thermo Fisher','Thermo Scientific','Pierce','Invitrogen']
  if(/^Cell Signaling Technology$|^CST$/i.test(b))return ['Cell Signaling Technology','Cell Signaling','CST']
  if(/^Atlas Antibodies$/i.test(b))return ['Atlas Antibodies','Sigma-Aldrich']
  if(/^sigma[ -]?aldrich$|^sigma$/i.test(b))return ['Sigma-Aldrich','Sigma']
  return [b]
}
export function paperQuery(q, p) {
  if (!p) return keywordQuery(q)
  const sku = 'METHODS:'+quote(p.sku)
  const manufacturers = manufacturerAliases(p.brand)
  const pair = '('+sku+' AND ('+manufacturers.map(b=>'METHODS:'+quote(b)).join(' OR ')+'))'
  return p.rrid ? '('+pair+' OR '+quote(p.rrid)+')' : pair
}
export async function papers(q,p,signal,request=fetch) {
  if (!clean(q) || restricted(q)) throw Error('不支持此查询')
  const query = paperQuery(q,p)
  const url = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?'+new URLSearchParams({query,format:'json',pageSize:'6',resultType:'lite'})
  // Leave room below the host's 20 s tool deadline, even if the first
  // connection or read stalls. Cancellation must never start another request.
  const deadline=AbortSignal.timeout(18000)
  let doc
  for(let attempt=0;attempt<2;attempt++){
    signal?.throwIfAborted()
    deadline.throwIfAborted()
    const stop=AbortSignal.any([...(signal?[signal]:[]),deadline,AbortSignal.timeout(attempt?9000:8500)])
    try{
      const res=await request(url,{signal:stop,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
      if(!res.ok){
        const err=Error('Europe PMC HTTP '+res.status)
        err.status=res.status
        throw err
      }
      doc=await res.json()
      if(!Number.isInteger(doc.hitCount)||doc.hitCount<0||!Array.isArray(doc.resultList?.result))throw Error('Europe PMC 数据不完整')
      break
    }catch(err){
      signal?.throwIfAborted()
      deadline.throwIfAborted()
      if(attempt||err.status&&![408,500,502,503,504].includes(err.status))throw err
      await new Promise(done=>setTimeout(done,200))
    }
  }
  const seen = new Set()
  const results = doc.resultList.result.flatMap(r=>{
    const id = r.doi?.toLowerCase() || r.pmid || r.pmcid || r.id
    if(!id || seen.has(id) || !r.title || !r.source || !r.id) return []
    seen.add(id)
    return [{title:r.title.replace(/<[^>]*>/g,'').slice(0,450),year:r.pubYear,journal:r.journalTitle,
      doi:r.doi,pmid:r.pmid,pmcid:/^PMC[1-9][0-9]{0,10}$/.test(r.pmcid)?r.pmcid:undefined,openAccess:r.isOpenAccess==='Y',url:'https://europepmc.org/article/'+encodeURIComponent(r.source)+'/'+encodeURIComponent(r.id)}]
  })
  return {query,mode:p?'manufacturer+sku':'keywords',hitCount:doc.hitCount,results,
    notice:(doc.hitCount?'':'当前检索式无命中，请复核英文术语或单独查货号。')+'检索命中不等于产品引用。核对原文中品牌、货号及应用。'}
}
export const guides = [
  {match:/\bBCA\b|蛋白定量|蛋白浓度|总蛋白含量|BCA法|BCA试剂/i, title:'比较样品的总蛋白浓度',readout:'比较经空白校正后、处于校准范围内的各组浓度。把独立样本作为分析单位，技术重复用于估计测量误差。',checks:'保留基质空白和独立质控样。先核对样品基质与试剂盒的兼容性，超出校准范围的读数不做外推。',reference:'Smith 等 · Analytical Biochemistry · 1985',url:'https://pubmed.ncbi.nlm.nih.gov/3843705/',items:[['BCA','定量试剂盒，核对基质兼容性'],['BSA','校准标准品，确认试剂盒是否已含'],['微孔板','板式读数时核对透光性与仪器规格'],['吸头','匹配移液器量程']]},
  {match:/\bWB\b|western\s*blot|蛋白印迹|免疫印迹|WB检测|做WB|WB比较|WB分析/i,title:'比较目标蛋白的相对丰度',readout:'预先确定比较组、独立样本和主要条带。按独立样本报告归一化信号与组间差异，同时保留原始图像。',checks:'按物种和 WB 应用核对抗体特异性，保留阳性与阴性参照。先验证内参是否稳定，必要时评估总蛋白归一化。两种内参仅作备选。',reference:'Uhlén 等 · Nature Methods · 2016',url:'https://doi.org/10.1038/nmeth.3995',items:[['目标蛋白一抗','按靶标、物种和应用核实'],['GAPDH 抗体','内参候选，先验证稳定性'],['β-actin 抗体','另一种内参候选'],['二抗','与一抗宿主和检测系统匹配'],['PVDF 膜','核对转印系统要求'],['蛋白分子量标准','辅助判断条带位置'],['预制胶','匹配目标蛋白范围'],['显色或发光试剂','与检测系统匹配']]},
  {match:/ATP|细胞活[性力]|cell viability/i,title:'用 ATP 信号评估相对细胞活力',readout:'按独立样本比较扣除背景后的相对发光信号，同时报告变异。ATP 是间接指标，代谢变化也会改变读数。',checks:'设背景空白、匹配的参照组和检测干扰对照。关键结论应以不同原理的读数复核。',reference:'Riss 等 · Assay Guidance Manual',url:'https://www.ncbi.nlm.nih.gov/books/NBK144065/',items:[['ATP 细胞活力','确认标注为细胞活力检测的发光试剂盒'],['白色微孔板','核对发光读板仪要求'],['吸头','匹配量程及耗材要求']]}
]
export function plan(goal) {
  if (!clean(goal) || restricted(goal)) return null
  const g = guides.find(x=>x.match.test(goal))
  if (!g) return null
  return {title:g.title,readout:g.readout,checks:g.checks,reference:g.reference,url:g.url,items:g.items.map(([name,role])=>({name,role}))}
}
export function csv(rows) {
  return '\ufeff'+rows.map(row=>row.map(v=>{
    let s = String(v??'')
    if (/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/.test(s) || /^[\t\r\n]/.test(s)) s="'"+s
    return '"'+s.replace(/"/g,'""')+'"'
  }).join(',')).join('\r\n')
}
