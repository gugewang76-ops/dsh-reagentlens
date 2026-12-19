// Shared by the renderer, host and private store. External links are never
// interpreted as a request to fetch an arbitrary destination.
import {fold,packKey,bounded,goodText,publicLink,safeRow,validDate,offerId,supplierId,moneyOK} from './warehouse-data.js'

export const vendors=Object.freeze({
  ptg:{brand:'Proteintech',company:'武汉三鹰生物技术有限公司',contact:'027-87531629 · proteintech-cn@ptglab.com'},
  affinity:{brand:'Affinity Biosciences',company:'亲科生物 · 中国官网',contact:'info@affbiotech.com'},
  abc:{brand:'ABclonal',company:'武汉爱博泰克生物科技有限公司',contact:'400-999-6126'},
  cst:{brand:'Cell Signaling Technology'},
  atlas:{brand:'Atlas Antibodies'},
  beyo:{brand:'Beyotime',company:'上海碧云天生物技术股份有限公司'}
})
export const vendorFor=brand=>Object.keys(vendors).find(k=>vendors[k].brand===brand)
export const approvedSku=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9._-]{1,46}$/i.test(s)&&!s.includes('..')&&goodText(s)
export const packOK=s=>typeof s==='string'&&/^[1-9]\d{0,4}(?:\.\d{1,3})?\s*(?:[uμµmn]?[gl]|tests?|次|支|瓶|盒)$/iu.test(s)
const validLeaf=leaf=>!!leaf&&!leaf.includes('..')&&!leaf.includes('%')&&!leaf.includes('//')
export function vendorPage(link,brand,sku){
  if(!approvedSku(sku)||typeof link!=='string'||!publicLink(link)||publicLink(link)!==link)return ''
  const u=new URL(link),h=u.hostname,p=u.pathname,t=fold(p),id=fold(sku)
  if(!validLeaf(p)||u.search)return ''
  let ok=false
  switch(vendorFor(brand)){
    case 'ptg': ok=h==='www.ptgcn.com'&&/^\/products\/[a-z0-9_.()+,-]{3,175}\.htm$/i.test(p)&&t.endsWith('-'+id+'.htm');break
    case 'affinity': ok=h==='affbiotech.cn'&&/^\/goods-\d{1,8}-[A-Z0-9]+-[a-z0-9_.,()+-]{2,164}\.html$/i.test(p)&&fold(p.split('-')[2])===id;break
    case 'abc': ok=h==='abclonal.com.cn'&&p==='/catalog/'+sku;break
    case 'cst': ok=h==='www.cellsignal.cn'&&/^\/products\/primary-antibodies\/[a-z0-9-]{2,165}\/\d{3,7}$/.test(p)&&p.endsWith('/'+sku);break
    case 'atlas': ok=h==='www.atlasantibodies.com'&&/^\/products\/primary-antibodies\/[a-z0-9-]+\/[a-z0-9-]+\/$/i.test(p)&&t.endsWith('-'+id+'/');break
    case 'beyo': ok=/^www2?\.beyotime\.com$/.test(h)&&p==='/product/'+sku+'.htm';break
  }
  return ok?link:''
}
export function vendorImage(raw,brand,sku){
  if(brand==='Cell Signaling Technology'){
    // CST binds opaque delivery URLs through the Product's productID and
    // matching canonical URL, not through a human-readable filename.
    return /^\d{3,7}$/.test(sku)&&typeof raw==='string'&&/^https:\/\/media\.cellsignal\.com\/cdn-cgi\/imagedelivery\/JWox9JU8xLM9DWO4l_Iqsw\/[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}\/public$/.test(raw)?raw:''
  }
  if(!approvedSku(sku)||typeof raw!=='string'||raw.length>340||!/^https:\/\/[A-Za-z0-9.-]+\/[a-z0-9,._()+/-]+\.(?:jpe?g|png|webp)(?:\?[vt]=\d{6,16})?$/i.test(raw))return ''
  let u
  try{u=new URL(raw)}catch{return ''}
  const h=u.hostname,p=u.pathname,f=fold(p.split('/').pop()),id=fold(sku)
  if(u.href!==raw||!validLeaf(p))return ''
  let ok=false
  switch(vendorFor(brand)){
    case 'ptg': ok=h==='www.ptgcn.com'&&/^\/products\/pictures\/[^/]+$/i.test(p)&&f.includes('-'+id+'-');break
    case 'affinity': ok=h==='img.affbiotech.cn'&&/^\/images\/\d{6}\/(?:thumb_img\/)?[^/]+$/i.test(p)&&f.startsWith(id+'_');break
    case 'abc': ok=h==='abclonal.oss-cn-hangzhou.aliyuncs.com'&&p.split('/').length===2&&f.startsWith(id+'_');break
    case 'atlas': ok=h==='www.atlasantibodies.com'&&/^\/image\/\d+\/[^/]+$/i.test(p)&&f.startsWith(id+'-');break
  }
  return ok?raw:''
}
export function publicStorePage(link){
  const url=publicLink(link)
  return /^https:\/\/(?:www\.lifesbiology\.com\/productview\.php\?id=\d{1,10}|mall\.beyotime\.com\/portal\.do\?method=to_goods_detail&skuid=[a-z0-9._-]{1,72}&merchantCode=[a-z0-9._-]{1,72})$/i.test(url)?url:''
}
export function offerFor(raw,brand,sku,url){
  if(!raw||raw.market&&raw.market!=='CN'||raw.currency&&raw.currency!=='CNY'||raw.brand!==brand||fold(raw.sku)!==fold(sku)||!packOK(raw.size))return
  const source=vendorFor(brand)
  const row=safeRow(raw)
  if(!row||!['listed','verified'].includes(row.state))return
  if(row.provider==='mall'){
    if(!publicStorePage(row.url)||!row.url.startsWith('https://mall.beyotime.com/'))return
    if(/^(?:9999|99999|999999)$/.test(row.stock||''))delete row.stock
  }else if(row.provider==='life'){
    if(!/^https:\/\/www\.lifesbiology\.com\/productview\.php\?id=\d{1,10}$/.test(row.url))return
  }else if(row.provider==='beyo'&&brand==='Beyotime'){
    if(!/^https:\/\/www2?\.beyotime\.com\/goods\.do\?method=search&q=[^&]+$/.test(row.url))return
  }else if(!['ptg','affinity','abc'].includes(source)||source!==row.provider||row.url!==url||!vendorPage(url,brand,sku)||row.company!==vendors[source].company)return
  if(moneyOK(raw.lastPrice)&&validDate(raw.lastDate)&&raw.lastDate<row.date){
    row.lastPrice=raw.lastPrice
    row.lastDate=raw.lastDate
  }
  return row
}
export const priceRows=r=>r.store?.status==='current'?r.store.offers:[]
export const officialCount=r=>r.images.filter(i=>i.vendor).length
export function normalizeStore(input,brand,sku){
  if(!input||!validDate(input.checked)||!approvedSku(sku))return
  const merchant=publicStorePage(input.page)
  const page=vendorPage(input.page,brand,sku)||merchant
  if(!page)return
  const status=['current','unavailable','historical','unlisted'].includes(input.status)?input.status:'unlisted'
  const quotes=(Array.isArray(input.offers)?input.offers:[]).slice(0,10).map(r=>offerFor(r,brand,sku,page)).filter(Boolean)
  const offers=[...new Map(quotes.map(r=>[offerId(r),r])).values()].slice(0,6)
  if(merchant&&!offers.some(r=>r.url===merchant))return
  const reported=!merchant&&Number.isSafeInteger(input.reported)&&input.reported>=0&&input.reported<10000000?input.reported:null
  const attempted=validDate(input.attempted)?input.attempted:input.checked
  // If one seller is available and another times out, keep the last
  // accepted price from the missing seller separate from current quotes.
  const older=(Array.isArray(input.earlier)?input.earlier:[]).slice(0,12).map(r=>offerFor(r,brand,sku,page))
    .filter(r=>r?.price&&r.date<=attempted&&!offers.some(v=>v.price&&supplierId(v)===supplierId(r)))
    .sort((a,b)=>b.date.localeCompare(a.date))
  const earlier=older.filter((r,i)=>older.findIndex(v=>supplierId(v)===supplierId(r))===i).slice(0,6)
  const normalized=offers.length?(status==='current'?'current':'historical'):status==='unavailable'?'unavailable':'unlisted'
  // A successful detail page does not imply the entire manufacturer list
  // was checked. Retain bounded coverage metadata, never search URLs.
  const d=input.directory
  const directory=!merchant&&validDate(d?.stamp)&&Number.isSafeInteger(d.remaining)&&d.remaining>=0&&d.remaining<=100000?
    {stamp:d.stamp,remaining:d.remaining,incomplete:d.incomplete===true}:undefined
  return {page,...(merchant?{merchant:true}:{}),...(directory?{directory}:{}),...(earlier.length?{earlier}:{}),reported,checked:input.checked,attempted,status:normalized,offers}
}
export function withQuotes(card,rows,checked,old,failed=false){
  const page=card.store?.page
  if(!page)return card
  const last=old?.store?.offers||[]
  const earlier=[...last,...(old?.store?.earlier||[]),...(card.store.earlier||[])].filter(x=>x.price).sort((a,b)=>b.date.localeCompare(a.date))
  const offers=rows.map(r=>offerFor(r,card.brand,card.sku,page)).filter(Boolean).map(r=>{
    const prev=earlier.find(x=>x.company===r.company&&packKey(x.size)===packKey(r.size))
    return prev&&prev.date<r.date?{...r,lastPrice:prev.price,lastDate:prev.date}:r
  })
  const store=normalizeStore({...card.store,attempted:checked,status:offers.length?'current':failed?'unavailable':'unlisted',
    earlier,offers:offers.length?offers:failed?last:[]},card.brand,card.sku)
  return {...card,store}
}
export function makeOffer({brand,sku,name,page,date},size,price,stock,lead,basis='官网标价'){
  const provider=vendorFor(brand),meta=vendors[provider]
  if(!meta?.company||!moneyOK(price)||!packOK(size))return
  return offerFor({brand,sku,name,provider,state:'verified',type:'原厂官网',url:page,company:meta.company,contact:meta.contact,
    size:bounded(size,32),price,date,stock,lead,basis,market:'CN',currency:'CNY'},brand,sku,page)
}
