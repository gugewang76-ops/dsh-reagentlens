import {clean,plan,restricted} from './core.js'
const milkTest=q=>/(?:牛乳|牛奶|乳品|乳样|乳制品|\bmilk\b)/i.test(q)&&/(?:蛋白|protein|Bradford|BCA|考马斯)/i.test(q)
export function designFor(goal){
  if(!clean(goal)||restricted(goal))return null
  if(milkTest(goal))return {
    title:'比较乳样总蛋白，先排查基质偏差',
    readout:'同类乳样以独立生产批次为分析单位。先汇总批次内技术复孔，再比较各组和方法间的差异及置信区间。若同一样品同时用两种方法，保留配对关系。按最小关心差异和预试验变异估算批次数。',
    checks:'记录乳种、脂肪含量和加工方式。核对空白、校准范围、独立质控、稀释一致性和加标回收。基质偏差明显时可用参考方法复核，不能直接把显色强弱当成蛋白差异。',
    reference:'Hueso 等 · Frontiers in Nutrition · 2022 · PMC9513457',
    url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC9513457/',
    finding:'该研究比较了原乳样品及其超滤产物的多种定量方法。乳基质可能使 BCA 读数偏移，论文结果支持对去污剂兼容型 Bradford 做适用性评估。原文列出 Pierce 品名，未给出下列具体货号。研究结果不能外推到每种乳制品。',
    terms:'milk Bradford BCA lactose interference',
    items:[['23246','去污剂兼容型 Bradford 候选，先确认乳样适用性'],['23225','常规 BCA 比较候选，注意基质干扰'],['P0007','BSA 备选。先核对随盒标准品和独立质控需求'],['FPT010','采用板式读数时确认板底透光性、仪器与读数模式']].map(([name,role])=>({name,role}))
  }
  const g=plan(goal)
  if(!g)return null
  return {...g,terms:g.title.includes('ATP')?'ATP cell viability assay interference':g.readout.includes('条带')?'western blot antibody validation normalization':'BCA protein assay interference'}
}
