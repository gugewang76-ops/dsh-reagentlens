// Reviewed public identities, checked 2026-12-18. This is a small set of
// exact cross-references, not an inference based on a shared gene or clone.
const providers=[
  ["CAB000002","ENSG00000107796","ACTA2","Agilent","M0851","https://www.agilent.com/store/en_US/Prod-M085129-2/M085129-2","1A4","pack","https://www.agilent.com/en/product/immunohistochemistry/antibodies-controls/primary-antibodies/actin-%28smooth-muscle%29-%28concentrate%29-76542"],
  ["CAB000010","ENSG00000198851","CD3E","Agilent","M7254","https://www.agilent.com/store/en_US/Prod-M725401-2/M725401-2","F7.2.38","pack","https://www.agilent.com/en/product/immunohistochemistry/antibodies-controls/primary-antibodies/cd3-%28concentrate%29-76649"],
  ["CAB000316","ENSG00000026508","CD44","Agilent","M7082","https://www.agilent.com/store/en_US/Prod-M708201-2/M708201-2","DF1485","pack","https://www.agilent.com/en/product/immunohistochemistry/antibodies-controls/primary-antibodies/cd44-phagocytic-glycoprotein-1-%28concentrate%29-76630"],
  ["CAB000051","ENSG00000129226","CD68","Agilent","M0814","https://www.agilent.com/store/en_US/Prod-M081401-2/M081401-2","KP1","pack","https://www.agilent.com/en/product/immunohistochemistry/antibodies-controls/primary-antibodies/cd68-%28concentrate%29-76535"],
  ["CAB000066","ENSG00000129226","CD68","Agilent","M0876","https://www.agilent.com/store/en_US/Prod-M087601-2/M087601-2","PG-M1","pack","https://www.agilent.com/en/product/immunohistochemistry/antibodies-controls/primary-antibodies/cd68-%28concentrate%29-76550"],
  ["CAB000012","ENSG00000153563","CD8A","Agilent","M7103","https://www.agilent.com/store/en_US/Prod-M710301-2/M710301-2","C8/144B","pack","https://www.agilent.com/en/product/immunohistochemistry/antibodies-controls/primary-antibodies/cd8-%28concentrate%29-76631"],
  ["CAB000043","ENSG00000141736","ERBB2","Agilent","A0485","https://www.agilent.com/store/en_US/Prod-A048529-2/A048529-2","","pack","https://www.agilent.com/en/product/immunohistochemistry/antibodies-controls/primary-antibodies/c-erbb-2-oncoprotein-%28concentrate%29-154013"],
  ["CAB000039","ENSG00000131095","GFAP","Agilent","Z0334","https://www.agilent.com/store/en_US/Prod-Z033401-2/Z033401-2","","pack","https://www.agilent.com/en/product/immunohistochemistry/antibodies-controls/primary-antibodies/glial-fibrillary-acidic-protein-%28concentrate%29-76683"],
  ["CAB000058","ENSG00000148773","MKI67","Agilent","M7240","https://www.agilent.com/store/en_US/Prod-M724001-2/M724001-2","MIB-1","pack","https://www.agilent.com/en/product/immunohistochemistry/antibodies-controls/primary-antibodies/ki-67-antigen-%28concentrate%29-76646"],
  ["CAB002973","ENSG00000141510","TP53","Agilent","M7001","https://www.agilent.com/store/en_US/Prod-M700129-2/M700129-2","DO-7","pack","https://www.agilent.com/en/product/immunohistochemistry/antibodies-controls/primary-antibodies/p53-protein-%28concentrate%29-76616"],
  ["CAB000080","ENSG00000026025","VIM","Agilent","M7020","https://www.agilent.com/store/en_US/Prod-M702001-2/M702001-2","Vim 3B4","pack",""],
  ["CAB004417","ENSG00000172020","GAP43","Santa Cruz Biotechnology","sc-17790","https://www.scbt.com/p/gap-43-antibody-b-5","B-5","product"],
  ["CAB005197","ENSG00000111640","GAPDH","Santa Cruz Biotechnology","sc-20357","https://www.scbt.com/p/gapdh-antibody-v-18","","product"],
  ["CAB016392","ENSG00000111640","GAPDH","Santa Cruz Biotechnology","sc-47724","https://www.scbt.com/p/gapdh-antibody-0411","0411","product"],
  ["CAB004229","ENSG00000100030","MAPK1","Santa Cruz Biotechnology","sc-1647","https://www.scbt.com/p/erk-2-antibody-d-2","D-2","product"],
  ["CAB000148","ENSG00000132646","PCNA","Santa Cruz Biotechnology","SC-56","https://www.scbt.com/p/pcna-antibody-pc10","PC10","product"],
  ["CAB004587","ENSG00000161011","SQSTM1","Santa Cruz Biotechnology","sc-28359","https://www.scbt.com/p/sqstm1-antibody-d-3","D-3","product"],
  ["CAB076385","ENSG00000120217","CD274","Cell Signaling Technology","13684","https://www.cellsignal.cn/products/primary-antibodies/pd-l1-e1l3n-rabbit-monoclonal-antibody/13684","E1L3N","product"],
  ["CAB004076","ENSG00000171862","PTEN","Cell Signaling Technology","9559","https://www.cellsignal.cn/products/primary-antibodies/pten-138g6-rabbit-monoclonal-antibody/9559","138G6","product"],
  ["CAB080537","ENSG00000120217","CD274","GeneTex","GTX635975","https://www.genetex.com/Product/Detail/PD-L1-antibody-HL1041/GTX635975","HL1041","product"],
  ["CAB000112","ENSG00000026508","CD44","Merck","MAB4073","https://www.sigmaaldrich.com/US/en/product/mm/mab4073","VFF-18","product"],
  ["CAB001950","ENSG00000168036","CTNNB1","Merck","05-665","https://www.sigmaaldrich.com/US/en/product/mm/05665","8E7","product"],
  ["CAB001984","ENSG00000078018","MAP2","Merck","05-346","https://www.sigmaaldrich.com/GB/en/product/mm/05346","5F9","product"],
  ["CAB000087","ENSG00000039068","CDH1","Thermo Fisher","13-1700","https://www.thermofisher.com/antibody/product/E-cadherin-Antibody-clone-HECD-1-Monoclonal/13-1700","HECD-1","product"],
  ["CAB028364","ENSG00000039068","CDH1","Antibodies Inc. (Formerly ECM Biosciences)","CM1681","https://www.antibodiesinc.com/products/anti-e-cadherin-cytoplasmic-antibody-cm1681","M168","product"],
  ["CAB055505","ENSG00000102003","SYP","Leica Biosystems (Formerly Novocastra)","NCL-L-SYNAP-299","https://shop.leicabiosystems.com/ihc-ish/ihc-primary-antibodies/pid-synaptophysin","","product"],
  ["CAB037216","ENSG00000140941","MAP1LC3B","Sigma-Aldrich","L7543","https://www.sigmaaldrich.com/deepweb/assets/sigmaaldrich/product/documents/845/480/l7543dat.pdf","","pdf"],
  ["CAB013531","ENSG00000107796","ACTA2","Thermo Fisher","18-0106","https://tools.thermofisher.com/content/sfs/manuals/180106_Rev0808.pdf","1A4","pdf"],
  ["CAB002621","ENSG00000075624","ACTB","Thermo Fisher","RB-9421","https://documents.thermofisher.com/TFS-Assets/APD/Specification-Sheets/D12607.pdf","","pdf"],
  ["CAB039238","ENSG00000141510","TP53","Thermo Fisher","MS-187","https://tools.thermofisher.com/content/sfs/brochures/D11665~.pdf","DO-1","pdf"],
  ["CAB039239","ENSG00000141510","TP53","Thermo Fisher","MS-104","https://documents.thermofisher.com/TFS-Assets/APD/Specification-Sheets/D11608.pdf","PAb 240","pdf"]
]
const nci=[
  ["CAB079968","ENSG00000111640","GAPDH","CPTC-GAPDH-1","AB_3662918"],
  ["CAB080228","ENSG00000148773","MKI67","CPTC-MKI67-1","AB_2820268"],
  ["CAB079932","ENSG00000100030","MAPK1","CPTC-MAPK1-3","AB_2827854"],
  ["CAB079933","ENSG00000100030","MAPK1","CPTC-MAPK1-4","AB_2827855"],
  ["CAB080313","ENSG00000146648","EGFR","CPTC-EGFR-7","AB_2722051"],
  ["CAB080314","ENSG00000146648","EGFR","CPTC-EGFR-8","AB_2827847"],
  ["CAB080473","ENSG00000146648","EGFR","CPTC-EGFR-3","AB_3753123"],
  ["CAB080474","ENSG00000146648","EGFR","CPTC-EGFR-4","AB_2722048"],
  ["CAB080475","ENSG00000146648","EGFR","CPTC-EGFR-5","AB_2722049"],
  ["CAB080506","ENSG00000146648","EGFR","CPTC-sEGFR-1",""],
  ["CAB080507","ENSG00000146648","EGFR","CPTC-sEGFR-2",""],
  ["CAB080239","ENSG00000132646","PCNA","CPTC-PCNA-1","AB_2617307"],
  ["CAB080241","ENSG00000132646","PCNA","CPTC-PCNA-3","AB_2888965"],
  ["CAB080242","ENSG00000132646","PCNA","CPTC-PCNA-4","AB_2888966"],
  ["CAB080436","ENSG00000142208","AKT1","CPTC-AKT1-4","AB_2827858"],
  ["CAB080462","ENSG00000110092","CCND1","CPTC-CCND1-1","AB_2722031"],
  ["CAB080153","ENSG00000171862","PTEN","CPTC-PTEN-1","AB_2617320"],
  ["CAB080155","ENSG00000171862","PTEN","CPTC-PTEN-5","AB_2722097"],
  ["CAB080157","ENSG00000171862","PTEN","CPTC-PTEN-7","AB_2722099"]
]
const sources=new Map()
for(const [id,ens,gene,brand,sku,url,clone,type,page] of providers){
  sources.set(id,{ens,gene,brand,sku,seller:type==='pdf'?'':url,clone,ref:type==='pdf'?url:page||'',type})
}
for(const [id,ens,gene,sku,rrid] of nci){
  sources.set(id,{ens,gene,brand:'NCI-CPTAC',sku,rrid,type:'nci',ref:'https://antibodies.cancer.gov/detail/'+sku,
    seller:rrid?'https://dshb.biology.uiowa.edu/'+sku:''})
}
export function providerDetails(id,ens,gene,brand,sku){
  const row=sources.get(id)
  return row?.ens===ens&&row.gene===gene&&row.brand===brand&&row.sku===sku?{...row}:{}
}
export function registrationLink(r){
  if(!r.rrid)return ''
  if(r.rridVersion===24)return r.source.replace('www.proteinatlas.org','v24.proteinatlas.org')
  if(r.providerType==='nci'&&r.seller&&providerDetails(r.id,r.ens,r.gene,r.brand,r.sku).rrid===r.rrid)return r.seller
  return r.source
}
export const sourceLabel=r=>r.providerType==='nci'?'NCI 验证资料':r.providerType==='pdf'?'原厂说明书 · PDF':'原厂资料'
export const sellerLabel=r=>r.providerType==='nci'?'DSHB 产品页':r.providerType==='pack'?'原厂包装示例':'原厂图册与产品页'
