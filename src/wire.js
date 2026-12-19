// Minimal direct string contract, shared by the Web client and Host. Only
// the Host reads the catalog, opens the reviewed links and calls a model.
export const protocol='warehouse-2'
export const serviceKey='reagentWarehouse'
const stringCodec=limit=>({
  mode:'strict',typeSymbol:'dsh-reagentlens#string',
  create:()=>({parse(value){
    if(typeof value!=='string'||value.length>limit)throw Error('Invalid Reagent Warehouse message')
    return value
  }})
})
export const descriptors=[{
  id:'dsh-reagentlens#reagentWarehouse/run',namespace:serviceKey,service:serviceKey,method:'run',
  invocation:{kind:'direct'},parameters:[{name:'payload',wire:'payload',source:'json',codec:stringCodec(6000)}],
  result:stringCodec(560000),cancellation:{parameter:'signal'},sourceLocation:{file:'src/wire.js',line:12,column:1}
}]
export const remoteDefinition={package:'dsh-reagentlens',descriptors}
