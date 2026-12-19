// Official HTTPS pages selected by the bundled catalog. China sellers use the same
// capped transport with a separate closed allowlist in cn-live.js.
// Vendor HTML is discarded immediately. No cookies, scripts or redirects.
const sites=new Set(['www.thermofisher.cn','www.thermofisher.com','www.cwbio.com','www.gbiosciences.com',
  'beyotime.com','r.beyotime.com','www.ptglab.com','www.sigmaaldrich.com','www.promega.com','www.selleckchem.com'])
const decimal=String.raw`((?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]{1,2})?)(?![\d,.])`
const money=s=>Number(s?.replaceAll(',',''))
const safeAmount=n=>Number.isFinite(n)&&n>0&&n<1e8
const escape=s=>s.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&')
// In this line the seller expresses some volumes in mL and cases as
// racks. Crosswalks are per SKU. A unit conversion alone is insufficient.
const tips=new Map([
  ['94052000',[10,'μL','10ul','3.2']],
  ['94052100',[10,'μL','10ul','5.2']],
  ['94052200',[100,'μL','100ul','5.2']],
  ['94052300',[200,'μL','200ul','5.2']],
  ['94052350',[300,'μL','300ul','5.2']],
  ['94052410',[1000,'μL','1ml','7.1']],
  ['94052550',[5,'mL','5ml','14.7']]
])
export function tipFor(sku,pack){
  const data=tips.get(sku)
  if(!data)return null
  const [volume,unit,sellerSize,length]=data
  const count=sku==='94052550'?270:960
  if(pack?.size!==count+' 支')return null
  return {volume,unit,sellerSize,length,count,caseSize:count===960?'10x96':'5x54'}
}
export function pageText(html){
  return html.slice(0,2400000)
    .replace(/<!--[\s\S]*?-->/g,' ')
    .replace(/<(style|script|svg|noscript|template|head)\b[^>]*>[\s\S]*?<\/\1\s*>/ig,' ')
    .replace(/<[^<>]{0,10000}>/g,' ')
    .replace(/&(?:nbsp|ensp|emsp|#160|#x0*[aA]0);/gi,' ').replace(/&(?:yen|#165|#xffe5);/gi,'¥')
    .replace(/&(?:mu|#956|#x3bc);/gi,'μ').replace(/&(?:dollar|#36);/gi,'$').replace(/&(?:micro|#181);/gi,'μ').replace(/&(?:ndash|minus|#45);/gi,'-')
    .normalize('NFKC').replace(/\s+/g,' ').trim()
}
const bad='页面未能同时核实货号、规格与价格'
export function inspectPrice(p,raw){
  const body=pageText(raw)
  const host=new URL(p.url).hostname
  const sku=escape(p.sku)
  const nearSku=new RegExp('(?:^|[^a-zA-Z0-9-])'+sku+'(?![a-zA-Z0-9-])','ig')
  if(!nearSku.test(body))return {state:'partial',note:'页面未定位到完整货号'}
  const result=(amount,extra={})=>safeAmount(amount)?{state:'verified',price:amount,...extra}:{state:'partial',note:bad}
  const pack=p.packs[0]
  if(p.packs.length!==1)return {state:'partial',note:'多规格页面，请逐项确认订货编码和价格'}
  if(host==='www.thermofisher.cn'&&pack.region==='CN'&&pack.currency==='CNY'){
    const size=pack.size.normalize('NFKC').replace(/\s+/g,'').toLowerCase()
    let found=body.match(new RegExp('货号\\s*(?:数量\\s*)?'+sku+'\\s+(.{1,52}?)\\s+货号\\s*'+sku+'\\s*价格\\s*\\(CNY\\)\\s*'+decimal+'(.{0,120})','i'))
    const tip=tipFor(p.sku,pack)
    if(tips.has(p.sku)){
      if(!tip||!/带滤芯移液器吸头/.test(body))return {state:'partial',note:bad}
      const exact=body.match(new RegExp('货号\\s*'+sku+'\\s*价格\\s*\\(CNY\\)\\s*'+decimal+'(.{0,110}?)Case of '+tip.count+'\\s*添加至购物车\\s*容积\\(公制\\):\\s*'+tip.volume+'\\s*'+tip.unit+'\\b(?:\\s*长度\\(公制\\):\\s*([0-9.]+)\\s*cm)?','i'))
      if(!exact||exact[3]&&exact[3]!==tip.length)return {state:'partial',note:'本轮未核实吸头的货号、容积与整包装。'}
      found=[exact[0],size,exact[1],exact[2].trim()||'Each']
    }
    if(!found){
      const selected=body.match(new RegExp('货号\\s*'+sku+'\\s*价格\\s*\\(CNY\\)\\s*'+decimal+'(.{0,110}?)添加至购物车\\s+数量:\\s*(.{1,38}?)\\s+(?:最大浓度:|请求批量|价格\\()','i'))
      if(selected)found=[selected[0],selected[3].replace(/\s*试剂盒$/,''),selected[1],selected[2]]
    }
    if(found){
      const actual=found[1].replace(/\s+/g,'').toLowerCase()
      const same=actual===size||p.sku==='A22066'&&size==='1盒(200–1000次)'&&actual==='1kit'&&/ATP 含量测定试剂盒,\s*200[-–]1,?000 次检测/i.test(body)||p.sku==='23246'&&/^300(?:testtubeassays|管次|次试管检测)$/i.test(actual)
      if(!same)return {state:'partial',note:'页面包装与目录不一致'}
      const tail=found[3].trim()
      const sale=tail.match(new RegExp('^(?:(飞享价|优惠价|网上优惠价|在线优惠价|线上优惠价|促销价)\\s*){0,2}Ends:\\s*(\\d{1,2}-[A-Za-z]{3}-\\d{4})\\s*'+decimal+'\\s*共减\\s*'+decimal,'i'))
      if(sale){
        const price=money(sale[3]),promo=money(found[2]),save=money(sale[4])
        if(safeAmount(promo)&&price>promo&&Math.abs(price-promo-save)<.001&&Number.isFinite(Date.parse(sale[2]+' UTC'))){
          return result(price,{promo,condition:sale[1]||'网页优惠',until:new Date(sale[2]+' UTC').toISOString().slice(0,10)})
        }
      }else if(/^(?:Each|每件|添加至购物车|每套)\b/i.test(tail))return result(money(found[2]))
    }
  }
  if(host==='www.cwbio.com'&&p.sku==='CW2011S'&&pack.currency==='CNY'&&pack.region==='CN'&&pack.size==='1600 微孔板次或 50 管次'){
    const match=body.match(new RegExp('¥\\s*'+decimal+'\\s+货号:\\s*CW2011S\\s+规格:\\s*1,?600 microplate assays or 50 tube assays\\b','i'))
    if(match){
      const availability=body.slice(match.index+match[0].length,match.index+match[0].length+52).match(/^\s*数量:\s*-\s*\+\s*\[\s*(现货|缺货|暂无库存|有货|无货|预订)\s*\]/)
      return result(money(match[1]),availability?{stock:availability[1]}:{})
    }
  }
  if(host==='www.gbiosciences.com'&&p.sku==='786-572'&&pack.currency==='USD'&&pack.region==='US'&&pack.size==='500 assays / 3300 micro-assays'){
    const match=body.match(new RegExp('Price\\s*\\(USD\\)\\s*(?:Qty\\s*)?786-572\\s+Micro Bicinchoninic Acid \\(BCA\\) Protein Assay\\s+500 Assays\\s*/\\s*3,?300 Micro-assays\\s*\\$\\s*'+decimal,'i'))
    if(match)return result(money(match[1]))
  }
  if((host==='beyotime.com'||host==='r.beyotime.com')&&pack.currency==='CNY'&&pack.region==='CN'){
    // Two category pages use per-bag or nested pack labels. Require one
    // matching table row and independently confirm the unit or struck price.
    if(['FTIP620-10bxs','FPT010'].includes(p.sku)){
      const rows=[...raw.replace(/<!--[\s\S]*?-->|<(script|template|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/ig,' ')
        .matchAll(/<tr\b[^>]*>([\s\S]{0,18000}?)<\/tr\s*>/ig)]
        .filter(r=>pageText(r[1]).startsWith(p.sku+' '))
      if(rows.length!==1)return {state:'partial',note:bad}
      const html=rows[0][1],row=pageText(html)
      if(p.sku==='FPT010'&&pack.size==='1 个'){
        const m=row.match(new RegExp('^FPT010 96孔板\\(平底,\\s*带盖\\) '+decimal+'元/个 1个/袋 '+decimal+'元/袋 加入购物车$'))
        if(m&&money(m[1])===money(m[2]))return result(money(m[2]))
      }
      if(p.sku==='FTIP620-10bxs'&&pack.size==='96 支 × 10 盒'){
        const base='^FTIP620-10bxs BeyoGold(?:TM)?无菌盒装吸头\\(1-200μl,\\s*黄色\\) '
        const size='96个/盒,\\s*10盒/箱 '
        const m=row.match(new RegExp(base+'促 '+size+decimal+'元 '+decimal+'元 加入购物车$','i'))
        if(m&&safeAmount(money(m[1]))&&money(m[1])<money(m[2])){
          const strike=html.match(/<div\b[^>]*text-decoration:\s*line-through[^>]*>\s*([\d,.]+)元\s*<\/div>/i)
          if(strike&&money(strike[1])===money(m[2]))return result(money(m[2]),{promo:money(m[1]),condition:'页面促销',undated:true})
        }
        const plain=row.match(new RegExp(base+size+decimal+'元 加入购物车$','i'))
        if(plain&&!/line-through|sku_promote|<del\b/i.test(html))return result(money(plain[1]))
      }
      return {state:'partial',note:'未能确认整包装的金额或优惠条件。'}
    }
    const size=escape(pack.size.normalize('NFKC')).replace(/\s+/g,'\\s*')
    const row=new RegExp('^'+sku+'\\s+[^¥元]{1,90}?\\s+'+size+'\\s*(?:¥\\s*'+decimal+'|'+decimal+'\\s*元)','i')
    for(const r of raw.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/ig)){
      if(r[1].length>18000)continue
      const match=pageText(r[1]).match(row)
      if(match)return result(money(match[1]??match[2]))
    }
  }
  return {state:'partial',note:pack.price==null?'官网货号可定位，价格需询价或登录核实':bad}
}
export async function official(p,signal,request=fetch,pages){
  return checkPage(p.url,signal,request,sites,html=>inspectPrice(p,html),p.packs[0].region==='CN',10000,pages)
}
async function readPage(url,stop,request,cn,date){
    const res=await request(url.href,{signal:stop,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
      headers:{accept:'text/html,application/xhtml+xml','accept-language':cn?'zh-CN,zh;q=0.9':'en-US,en;q=0.9'}})
    const limit=2400000
    if(res.status!==200||res.redirected||res.url&&res.url!==url.href||!/^text\/html\b|^application\/xhtml\+xml\b/i.test(res.headers.get('content-type')||'')||Number(res.headers.get('content-length'))>limit){
      // Cancellation of a tee branch can wait forever for the other reader.
      // A rejected response never participates in the shared body cache.
      res.body?.cancel()?.catch(()=>{})
      return {state:'failed',date,note:res.status===200?'页面格式、大小或地址异常':'来源响应 HTTP '+res.status}
    }
    const decoder=new TextDecoder()
    let raw='',bytes=0
    for await(const chunk of res.body){
      bytes+=chunk.length
      if(bytes>limit)throw Error()
      raw+=decoder.decode(chunk,{stream:true})
    }
    stop.throwIfAborted()
    return {html:raw+decoder.decode()}
}
export async function checkPage(address,signal,request,allowed,inspect,cn=true,ms=10000,pages){
  const date=new Date().toISOString()
  let onStop
  try{
    const url=new URL(address)
    if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash||!allowed.has(url.hostname))throw Error()
    const stop=AbortSignal.any([signal,AbortSignal.timeout(ms)])
    stop.throwIfAborted()
    const page=pages?.get(url.href)??readPage(url,stop,request,cn,date)
    if(pages)pages.set(url.href,page)
    const interrupted=new Promise((_,reject)=>{
      onStop=()=>reject(stop.reason)
      stop.addEventListener('abort',onStop,{once:true})
      if(stop.aborted)onStop()
    })
    try{
      const result=await Promise.race([page,interrupted])
      stop.throwIfAborted()
      if(result.state==='failed')return result
      return {...inspect(result.html),date}
    }finally{stop.removeEventListener('abort',onStop)}
  }catch(error){
    signal.throwIfAborted()
    return {state:'failed',date,note:error.name==='TimeoutError'?'页面访问超时':'页面暂时无法读取，请打开来源核对'}
  }
}
