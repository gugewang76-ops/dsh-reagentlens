import {compactAntibodies} from './ab-service.js'
import {productToken} from './ab-sources.js'
import {brandName,fold,publicTerm} from './warehouse-data.js'
import {conciseWarehouse} from './warehouse.js'
import {keyOf,restricted,unavailable} from './core.js'
import {buyBook,compactMarket,brandOnly} from './sourcing.js'
import {findChannels,shortChannels,findItems,cityNames,provinces,brandMatch,orderedVariant} from './china.js'
export function toolFacade(products,china,run,lookup,auto=false){
  return async(args,context={})=>{
    const {query,province='',city='',customer='',region='',domestic=false,verify=auto&&!domestic&&args.literature!==true}=args
    const signal=context.signal||AbortSignal.timeout(51000)
    signal.throwIfAborted()
    if(typeof query!=='string'||!query.trim()||query.length>125||!['','CN','US','JP','GLOBAL'].includes(region)||
      province&&!provinces.includes(province)||!['','科研','企业'].includes(customer))throw Error('请核对产品名和省份简称。')
    if(typeof city!=='string'||city.length>25||city&&(!province||!cityNames(china.rows,province).includes(city.trim().replace(/市$/u,''))))return JSON.stringify({notice:'该市区未在当前省区名录中匹配，可省略市区再按省份查询。'})
    if(restricted(query+' '+(args.manufacturer||'')))return JSON.stringify({notice:unavailable})
    if(args.manufacturer!=null&&(typeof args.manufacturer!=='string'||args.manufacturer.length>80))throw Error('请填写品牌名。')
    if(args.antibody===true&&run.antibodies){
      const manufacturer=args.manufacturer?.trim()?brandName(publicTerm(args.manufacturer)):''
      const term=publicTerm(query)
      const selected=manufacturer&&productToken(term)&&!/^AB_/i.test(term)?publicTerm(manufacturer+' '+term):term
      const data=await run.antibodies({op:'antibodies',query:selected,refresh:args.verify===true},signal)
      const list=manufacturer?data.cards.filter(c=>fold(brandName(c.brand))===fold(manufacturer)):data.cards
      return JSON.stringify({...compactAntibodies({...data,cards:list}),...(manufacturer?{manufacturer}: {})})
    }
    const location={province,city,customer,order:orderedVariant(query)}
    const forBrand=()=>brandOnly(china,args.manufacturer||query,location)
    const routes=p=>{
      // Pricing uses exact product identity and never a plain SKU join across brands.
      const book=buyBook(p,china,location)
      const directory=findChannels(china.rows,products,{query:p.sku,...location})
      const top=book.warning?[book.warning]:[...book.agents,...directory.filter(r=>r.type==='国内商品页')]
      const {sample,note,...prices}=compactMarket(book)
      return {...shortChannels(top,china.checked,2),total:directory.length,...prices}
    }
    const matched=findItems(products,query,'',region==='CN'?'':region)
    const candidates=matched.filter(p=>!args.manufacturer||brandMatch(p,args.manufacturer))
    if(domestic&&!verify){
      const rows=args.manufacturer&&!candidates.length?forBrand():findChannels(china.rows,products,{query,...location})
      const brief=shortChannels(rows,china.checked,6)
      if(candidates.length===1)brief.china=compactMarket(buyBook(candidates[0],china,location))
      if(!rows.length)brief.next='当前目录没有该组合。可在试剂仓库国内采购页查看综合平台。不能据此推断无法购买。'
      return JSON.stringify(brief)
    }
    if(!verify){
      const data=JSON.parse(await lookup(args,context))
      if(args.literature!==true&&Array.isArray(data.products)){
        for(const item of data.products.slice(0,4)){
          const p=candidates.find(p=>keyOf(item)===keyOf(p))
          if(p)item.domestic=routes(p)
        }
        if(!data.products.length&&candidates.length===1)data.china=routes(candidates[0])
        if(!data.products.length&&!candidates.length)data.domestic=shortChannels(forBrand(),china.checked,3)
      }
      return JSON.stringify(data)
    }
    const result=run.explore?await run.explore({query,manufacturer:args.manufacturer,extended:args.extended!==false,noTicket:true,includeCatalog:candidates.length>0},signal):null
    const warehouse=conciseWarehouse(result,china,location)
    if(result&&!result.catalog?.rows?.length)return JSON.stringify({matched:result.rows.length,chinaReceipt:1,location,subject:forBrand()[0]?.brand,domestic:shortChannels(forBrand(),china.checked,3),warehouse})
    if(!candidates.length)return JSON.stringify({matched:0,chinaReceipt:1,location,subject:forBrand()[0]?.brand,domestic:shortChannels(forBrand(),china.checked,4),
      next:'目录外产品只列品牌窗口。用国内公开商品页核对制造商、完整货号与包装，未知项待询。'})
    const picked=candidates.slice(0,4)
    const {rows}=result?.catalog||await run({op:'products',keys:picked.map(keyOf),noTicket:true},signal)
    const compact=rows.map(({name,brand,sku,url,packs,checked,current,note,reviewed,lit,fact,referenceUrl,market})=>({
      name,brand,sku,url,current,snapshot:{checked,packs,note},
      reviewed:reviewed.slice(0,2).map(({url,locator})=>({url,locator})),fact,referenceUrl,
      literature:{source:lit.source,note:lit.note,error:lit.error,link:lit.link,hits:lit.hitCount,checkedAt:lit.checkedAt,checks:lit.checks,
        leads:lit.results.filter(r=>r.productLead).map(r=>r.productLead),candidates:lit.results.slice(0,2).map(r=>[r.title.slice(0,110),r.url])},
      domestic:routes({name,brand,sku,url,packs,checked,current,market})
    }))
    return JSON.stringify({chinaReceipt:1,location,matched:candidates.length,reviewed:compact.length,products:compact,warehouse,
      notice:'current 为官网同货号同规格核对，日期以 date 为准，可能复用 10 分钟内的核对。snapshot 为旧快照。domestic.cny 按规格比较国内公开标价，促销与库存另核。hits 不是引用数，leads 仅为近邻线索。已核实页勿重复打开。'})
  }
}
