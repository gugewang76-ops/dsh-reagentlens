# 试剂目录的来源与价格口径

## 在线抗体来源

随包的人类靶点名称来自 [HGNC Complete Set](https://www.genenames.org/download/) 的 2026 年 12 月 18 日版本，遵循 [HGNC 发布许可 CC0](https://www.genenames.org/about/license/)。从 45,633 条记录中选取获批的蛋白编码基因，排除三个以 @ 结尾的基因簇。保留 19,299 个正式符号、37,949 个唯一别名或旧名、19,054 个单一 UniProt 标识与 19,259 个 Ensembl 标识。1,397 个名称涉及多个候选。具体产品和供应情况由公开来源另行查证。

索引在维护时生成。原始表不打包，数据源和文件摘要保存在 `src/ab-genes.json` 的元数据中。可在源码目录使用 `python3 scripts/gene-index.py <hgnc_complete_set.txt> --date 2026-12-18` 从同期 [TSV 文件](https://storage.googleapis.com/public-download-files/hgnc/tsv/tsv/hgnc_complete_set.txt) 重建。下载链接指向滚动更新的文件，请使用实际发布日期。

| 入口 | 使用信息 | 限制 |
|---|---|---|
| [UniProt](https://www.uniprot.org/) 和 [Human Protein Atlas](https://www.proteinatlas.org/) | 人源靶点标识、图谱列、验证图片和图谱题录 | 核对唯一标识及应用标签 |
| [Proteintech 中国](https://www.ptgcn.com/products/SOX2-Antibody-11064-1-AP.htm) | 目录、商品图、引用表、人民币价格和交付标注 | 价格表须匹配母货号及带包装的 SKU |
| [Affinity 中国](https://affbiotech.cn/goods-4447-AF5140-SOX2_Antibody.html) | 货号、应用图册、PubMed 题录与公开价 | 仅从对应商品引用区读取文献 |
| [ABclonal 中国](https://abclonal.com.cn/catalog/A29008) | 公开选品列表、商品身份、图像、人民币价和供货状态 | 核实页面标题、靶点及结构化商品数据 |
| [Cell Signaling Technology](https://www.cellsignal.cn/products/primary-antibodies/sox2-antibody/2748) | 一抗索引、商品、图册、应用和物种 | 背景参考资料单列，美元价格不折算 |
| [Atlas Antibodies](https://www.atlasantibodies.com/) | 按 HPA 货号定位原厂图册 | 网址和图片必须对应同一标识 |
| [碧云天](https://www2.beyotime.com/goods.do?method=search&q=SOX2)、[莱弗思](https://www.lifesbiology.com/productview.php?id=704445)、[碧云商城](https://mall.beyotime.com/) | 公开商品、包装、价格、库存或询价入口 | 保留各渠道标识，按有效独立商家计数 |

上述链接为核对入口。前台展示依赖站点当时返回的公开信息。厂商图像的版权和许可分别归其提供方，HPA 授权仅覆盖相应图谱材料。打包文件不包含原厂图像文件。

截至 2026 年 12 月 18 日，种子目录收录 11 个品牌或标准品发行机构的 39 个货号，共 47 种包装。44 种包装有可查目录价，3 种保留询价。它用于演示有来源的商品对比，覆盖范围有限，未收录的产品仍可能在售。

## 如何读一条记录

- `checked` 记录人工核查日。部分厂商网页由搜索索引提供，抓取时间可能更早。目录不会自动刷新，也不代表库存、含税到手价或机构协议价。
- `price` 按对应包装的厂商公开标价原币记录。页面同时列出原价和活动价时，价格字段取原价，备注保留核查时显示的优惠及已知截止日。待询价记为 `null`，预算不可视为零。中国、美国和日本地区标价分开显示，不能将金额直接相加或排序。
- `brand` 是用于检索的商品品牌、厂商家族或标准品发行机构。Thermo Fisher 含 Thermo Scientific 和 Invitrogen。美国 Sigma-Aldrich 站同时销售 Roche、Supelco 和 USP 产品。产品名、别名与备注补充子品牌、销售渠道、克隆号或 CAS 号。
- `applications` 摘取与选型相关的用途，未列全所有厂商申报应用。`note` 也包含编辑整理的核对建议。先确认产品身份、说明书与证书，再判断适用性。研究用小分子和参考标准品不作临床用药指导。
- `url` 指向报价来源或厂商产品页。碧云天采用公开分类页，请按整段货号定位，留意自动地区跳转。Proteintech 的两个规格取自厂商说明书，面向中国区标为待询价。Promega 的美国站也未核实到公开价格。没有采用 CiteAb 或 DeepBio 的商品数据。
- 同一厂商不同货号独立列出。一个基础货号下的多个规格共用一条时，保留包装描述和可查的订货号别名。特别留意 P0012 与 P0012S、P0007 与 23209、S3017 与 1044006 的区别。包装以体积标注时，不自行推算检测次数。

## 厂商来源

| 品牌或发行方 | 货号与核对链接 | 地区 | 包装与目录标价 |
| --- | --- | --- | --- |
| Beyotime | [P0012](https://beyotime.com/goods.do?lcode3=001002006&method=lcode3) | CN | 500 次 CNY 329.00 |
| Thermo Fisher | [23225](https://www.thermofisher.cn/order/catalog/product/cn/zh/23225) | CN | 1 L CNY 3088.00 |
| Thermo Fisher | [23227](https://www.thermofisher.cn/order/catalog/product/cn/zh/23227) | CN | 500 mL CNY 1919.00 |
| Thermo Fisher | [94052000](https://www.thermofisher.cn/order/catalog/product/94052000) | CN | 10 μL，3.2 cm，960 支 CNY 1854.61 |
| Thermo Fisher | [94052100](https://www.thermofisher.cn/order/catalog/product/94052100) | CN | 10 μL，5.2 cm，960 支 CNY 942.04 |
| Thermo Fisher | [94052200](https://www.thermofisher.cn/order/catalog/product/94052200) | CN | 100 μL，5.2 cm，960 支 CNY 1854.61 |
| Thermo Fisher | [94052350](https://www.thermofisher.cn/order/catalog/product/94052350) | CN | 300 μL，5.2 cm，960 支 CNY 1184.28 |
| Thermo Fisher | [94052410](https://www.thermofisher.cn/order/catalog/product/94052410) | CN | 1000 μL，7.1 cm，960 支 CNY 1462.41 |
| Thermo Fisher | [94052550](https://www.thermofisher.cn/order/catalog/product/94052550) | CN | 5 mL，14.7 cm，270 支 CNY 3222.17 |
| Beyotime | [P0012S](https://beyotime.com/goods.do?lcode3=001002006&method=lcode3) | CN | 200 次 CNY 172.00 |
| Beyotime | [P0010](https://beyotime.com/goods.do?lcode3=001002006&method=lcode3) | CN | 500 次 CNY 375.00 |
| Beyotime | [P0006](https://beyotime.com/goods.do?lcode3=001002006&method=lcode3) | CN | 1000 次 CNY 120.00 |
| Thermo Fisher | [23246](https://www.thermofisher.cn/order/catalog/product/cn/zh/23246) | CN | 300 次试管检测 CNY 2300.00 |
| Thermo Fisher | [23235](https://www.thermofisher.cn/order/catalog/product/cn/zh/23235) | CN | 500 mL CNY 3021.00 |
| CWBIO | [CW2011S](https://www.cwbio.com/product/detail/id/10290) | CN | 1600 微孔板次或 50 管次 CNY 398.00 |
| G-Biosciences | [786-572](https://www.gbiosciences.com/Protein-Quantification-Assays/Micro-Bicinchoninic-Acid-BCA-Protein-Assay) | US | 500 assays / 3300 micro-assays USD 289.00 |
| Beyotime | [P0007](https://beyotime.com/goods.do?lcode3=001002006&method=lcode3) | CN | 1 mL CNY 23.50 |
| Thermo Fisher | [23209](https://www.thermofisher.com/order/catalog/product/jp/ja/23209) | JP | 10 × 1 mL JPY 18200 |
| Beyotime | [AF0006](https://beyotime.com/goods.do?lcode=001005003001&method=lcode) | CN | 100 μL CNY 449.00 |
| Proteintech | [60004-1-Ig](https://www.ptglab.com/products/GAPDH-Antibody-60004-1-Ig.htm) | CN | 150 μL 待询价 |
| Beyotime | [AF0003](https://beyotime.com/goods.do?lcode=001005003001&method=lcode) | CN | 100 μL CNY 446.00 |
| Proteintech | [66009-1-Ig](https://www.ptglab.com/products/Pan-Actin-Antibody-66009-1-Ig.htm) | CN | 150 μL 待询价 |
| Beyotime | [S0026](https://beyotime.com/goods.do?lcode3=001004001&method=lcode3) | CN | 200 次 CNY 1065.00 |
| Thermo Fisher | [A22066](https://www.thermofisher.cn/order/catalog/product/cn/zh/A22066) | CN | 1 盒（200–1000 次） CNY 5573.00 |
| Beyotime | [S0027](https://beyotime.com/goods.do?lcode3=001004001&method=lcode3) | CN | 200 次 CNY 1407.00 |
| Beyotime | [FTIP620-10bxs](https://beyotime.com/goods.do?lcode3=003001002&method=lcode3) | CN | 96 支 × 10 盒 CNY 120.00 |
| Thermo Fisher | [94052300](https://www.thermofisher.cn/order/catalog/product/94052300) | CN | 960 支 CNY 1061.24 |
| Beyotime | [FPT010](https://beyotime.com/goods.do?lcode3=003001003&method=hc_lcode3) | CN | 1 个 CNY 5.70 |
| Sigma-Aldrich | [C0750](https://www.sigmaaldrich.com/US/en/product/sial/c0750) | US | 5 g USD 32.40，100 g USD 65.70，500 g USD 220.00，1 kg USD 377.00 |
| Sigma-Aldrich | [56396](https://www.sigmaaldrich.com/US/en/product/sial/56396) | US | 100 mg USD 147.00 |
| Beyotime | [P1005](https://r.beyotime.com/goods.do?lcode=001002004002&method=lcode) | CN | 1 mL CNY 307.00 |
| Sigma-Aldrich | [P8340](https://www.sigmaaldrich.com/US/en/product/sigma/p8340) | US | 1 mL USD 116.00，5 mL USD 411.00 |
| Roche | [CO-RO](https://www.sigmaaldrich.com/US/en/product/roche/coro) | US | 20 片 USD 542.00，3 × 20 片 USD 1330.00 |
| Promega | [G7570](https://www.promega.com/products/cell-health-assays/cell-viability-and-cytotoxicity-assays/celltiter_glo-luminescent-cell-viability-assay/) | US | 10 mL 待询价 |
| Selleck | [S3017](https://www.selleckchem.com/products/aspirin-acetylsalicylic-acid/cas-number.html) | US | 50 mg USD 147.00，1 g USD 670.00 |
| USP | [1044006](https://www.sigmaaldrich.com/US/en/product/usp/1044006) | US | 500 mg USD 455.00 |
| Supelco | [PHR1004](https://www.sigmaaldrich.com/US/en/product/sial/phr1004) | US | 1 g USD 122.00 |
| Supelco | [PHR1005](https://www.sigmaaldrich.com/US/en/product/sial/phr1005) | US | 1 g USD 125.00，10 g USD 730.00 |
| Selleck | [S4506](https://www.selleckchem.com/products/acetazolamide/cas-number.html) | US | 50 mg USD 147.00，200 mg USD 297.00 |

## 交叉核对

- 碧云天 [内参候选表](https://m.beyotime.com/html/western.htm?v=1) 可按 AF0003 和 AF0006 查到 WB 相关用途。另有[移动端蛋白定量目录](https://m.beyotime.com/mobilegoods.do?lcode3=001002006&method=lcode3)可复核 P0006、P0007、P0010、P0012、P0012S。
- Proteintech 的 [60004-1-Ig 说明书](https://www.ptglab.com/products/Pictures/pdf/60004-1-Ig.pdf)与 [Antibody Registry AB_2107436](https://www.antibodyregistry.org/search.php?q=AB_2107436) 对应。另见 [66009-1-Ig 说明书](https://www.ptglab.com/Products/Pictures/pdf/66009-1-Ig.pdf)与 [Antibody Registry AB_2687938](https://www.antibodyregistry.org/AB_2687938)。将厂商验证用途与文献提及区分开，未复制其动态的文献计数。
- [Promega 相关产品表](https://www.promega.com/-/media/files/resources/protocols/technical-manuals/101/apolive-glo-multiplex-assay-protocol.pdf#page=17)将 G7570 对应到 10 mL。该商品的细胞活力用途取自上表产品页。
- Selleck 采用注明 USD 的官网订购表。另可从中国站核对 [S3017](https://www.selleck.cn/products/aspirin-acetylsalicylic-acid.html) 和 [S4506](https://www.selleck.cn/products/acetazolamide.html) 的身份与用途。未将本地化页面中没有明确币种的数字作为人民币报价。

## 复核和更新

按品牌、货号、地区和包装定位原页。分别复核货品名称与规格，再核对价格、币种、折扣条件和截止日期。网页不再显示价格时清空对应价格并注明待询，更新核查日和本文档。商品停产、编号变更或后缀变化时先核对身份，避免把旧论文使用证据转移给新产品。

## 国内采购名录

2026 年 12 月 18 日核对的国内渠道共 789 条，涉及 297 个品牌条目，含 15 个跨品牌采购和询价入口。精确货号页面、代理关系、区域记录与同名企业分别统计。统计量描述本次目录，不代表国内市场份额或全国企业总数。

| 证据 | 规模与核实方式 |
| --- | --- |
| 国内商品页 | 30 个货号可在中国区产品页或目录定位。原始报价仍按上表地区和币种保留，不能据此认定可发货 |
| 地区限制 | [赛默飞中国 23209](https://www.thermofisher.cn/order/catalog/product/cn/en/23209) 的历史页面曾提示在访问地区不可订购。请向品牌核实当前状态 |
| 品牌订购和查代理 | 国内客服电话、订货邮箱、货号直购与区域查询页面。集团入口只供转询，须核对具体子品牌 |
| 厂家列名 | 21 个品牌，326 个公开名称，367 组品牌和单位对应关系，按地区拆分后 414 条。以原厂名录为准。涉及范围或机构限制时，必须核实本单位适用性 |
| 供应商目录 | 271 个供应方披露的品牌条目。未经原厂确认，不作为有效授权或现货证据 |
| 机构采购及询价 | 综合平台可查商品或询价。单位是否开通、具体上架店铺、合同和审核规则请在本单位确认 |

### 核实的示例

- [G-Biosciences 中国区名单](https://www.gbiosciences.com/distributors)和[武汉艾美捷的品牌页](https://amyjet.com/brand/G-Biosciences.shtml)均能对应品牌。询问 786-572 前请先核实供货范围、包装与货期，美国网页标价不能转换成国内成交价。
- [赛默飞中国货号直购](https://www.thermofisher.cn/store/v2/quick-order)、[默克中国站](https://www.sigmaaldrich.cn/CN/zh)、[普洛麦格授权渠道](https://minisite.promega.com.cn/purchase/index395.html)分别提供货号直购、目录检索或地区查询。品牌名相同的不同规格未必都可购买。
- [CST](https://www.cellsignal.cn/about-us/contact-us)、[三鹰](https://ptgcn.com/contact/)、[华安](https://huabio.cn/distributors)、[ABclonal](https://abclonal.com.cn/contact-us/)按其网页区域选项记录结果。名录中只有办事处地点时，不能据此推断独家或跨区权限。已知城市排除项优先，单位专属结果需在官网再选机构。未命中时只保留可核对的上级窗口。部分城市仍按供应商使用的历史名称列示。
- [梯希爱中国大陆名录](https://www.tcichemicals.com/CN/zh/distributor/index)按推荐、北方与南方检索。地址对应的是名录所在地。查[达科为](https://www.dakewe.com/shengwukeji.html)或[优宁维](https://www.univ-bio.com/brandList.html)的品牌目录时，把厂商列名和供方自述分开。

### 导出和维护

完整渠道表按来源与地区逐行展示。公司表只汇总当前条件下的原厂列名单位，保留各品牌的地区、限制与原始链接。名称按整理后的全称或名录用名去重，可能包含商号、机构、分部和不同语言名，未按工商登记核实是否同一主体。公开业务邮箱与总机按实际可得性填写。缺失时请打开名录，未收集个人手机。品牌与客户未知时不推定授权。

0.2.1 将代理单位公开座机、业务邮箱和原厂转询拆开。72 个单位有本次收集的直接业务联系方式。其余 254 个单位保留原始名录，均可通过相应品牌窗口转询。21 个品牌的窗口可包括海外客服或厂家指定的在华窗口，请按服务范围核实。新补充的直联来源包括 [梯希爱推荐名录](https://www.tcichemicals.com/CN/zh/users-guide/distributor/RecommendedDistributor)、[北方名录](https://www.tcichemicals.com/CN/zh/users-guide/distributor/NorthDistributor)、[南方名录](https://www.tcichemicals.com/CN/zh/users-guide/distributor/SouthDistributor)、[Biotium](https://biotium.com/authorized-distributors/asia/) 和 [Jackson ImmunoResearch](https://www.jacksonimmuno.com/ordering/distributors/)。没有拨打电话或发送邮件检验应答。

源文件为 `src/china.json`，公共目录日期保存在 checked。rows 存放不同的证据记录，list 和 providers 复用同一供应方来源。每次更新按原厂官网、公开订购说明和供应商目录分开核对。修订地区和客户限制后运行 `node scripts/directory.mjs`、`npm test`、`npm run packaging`，再检查 UI 和 CSV。链接会发生跳转、登录限制、过期或区域差异。页面本次可达不证明在售。目录不会在后台自动更新。

## 0.3.2 货号与渠道联动

在原目录以外，用 `src/commercial.json` 补充 22 组可逐项核验的国内商品与来源页映射。中国区商品页和商家另表存储。326 个原厂列名单位中，已有 81 个可找到企业电话或业务邮箱，另 245 个经品牌窗口转询。企业联络独立于具体品牌授权，有单独出处。

- [赛默飞 23225](https://www.thermofisher.cn/order/catalog/product/cn/zh/23225)与[宝信的两规格页面](https://baoxinbio.com.cn/product/56966.html?goods_id=116071)按 1 L 配对，[23227](https://www.thermofisher.cn/order/catalog/product/cn/zh/23227) 和[宝信 500 mL](https://baoxinbio.com.cn/product/56966.html)单独配对。另有[卓一](https://mall.beyotime.com/portal.do?method=to_goods_detail&skuid=S01910426&merchantCode=3011969040)与[威佳](https://mall.beyotime.com/portal.do?method=to_goods_detail&skuid=S04820100&merchantCode=whiga22)的登录询价和公开货期。平台列表与详情字段可能不一致。
- [赛默飞 94052300](https://www.thermofisher.cn/order/catalog/product/94052300)与[赛谱乐报价表](https://spl.simplab.cn/detail-9-53-c.html)均为 200 μL、每包装 960 支。94052000、94052100、94052200、94052350、94052410 也已逐行核对，94052550 的 5 × 54 支按 270 支计算。商家报价仍需复核有效性。
- [赛默飞中国支持](https://www.thermofisher.cn/cn/zh/home/support/contact-us-cn.html)提供[渠道合作伙伴授权核验](https://channelloa.thermofisher.com.cn/verification)。此链接仅为验证入口。广州威佳的企业电话参考 [ChemicalBook](https://www.chemicalbook.com/supplier/19638122/) 和[生物在线](https://wap.bioon.com.cn/company/intro?id=4363198981ee)，标注为第三方名录待核，平台客服另列。
- [普洛麦格中国 G7570](https://minisite.promega.com.cn/content/details99_2728.html)按销售单位与组分表核对。人民币口径见[中国站声明](https://minisite.promega.com.cn/other/law.html)。[北京平台商家](https://mall.beyotime.com/portal.do?method=to_goods_detail&skuid=S05895789&merchantCode=bylc1217)按其页面销售地区显示。
- [莱弗思 1 mL](https://www.lifesbiology.com/productview.php?id=566853)与[5 mL](https://www.lifesbiology.com/productview.php?id=566975)是 P8340 的不同订货号。[艾美捷 60004-1-Ig](https://www.amyjet.com/products/60004-1-Ig.shtml)按 150 μL 和 50 μL 分列。小包装不参与大包装价格排名。
- Selleck 中国区两个登记商品页的数字未明示币种时，只展示原标值和库存，不标作人民币。没有把采购平台、官网查代理页面或品牌名录当作逐货号的库存或价格证明。

使用 `node scripts/directory.mjs` 可以生成 4 份 CSV。其中 China-prices.csv 按快照核对日计算，包含产品与证据行、公司、原始链接、同款差价、活动限制和待核字段，不能当作实时采购合同。

## 内置抗体记录与开放搜索

通用快照的 39 个货号和抗体档案分别维护，存在交集，不能相加作为独立商品数量。抗体目录来自公开 HPA 验证表和人工核对的部分原厂资料。产品关联引用来自 HPA 或开放原文。多个货号可引用同一论文。登记信息以 [Antibody Registry](https://www.antibodyregistry.org/faq) 和原厂对应货号共同核对。未单独证实的条件无需猜测。

- [GAPDH 验证表](https://www.proteinatlas.org/ENSG00000111640-GAPDH/summary/antibody) 的每一列按自身编号匹配。图片均指向 Human Protein Atlas，按 [CC BY 4.0](https://www.proteinatlas.org/about/licence) 署名。登记在同一靶点下的其他货号不复用此列的图片。
- [Proteintech 60004-1-Ig](https://www.ptgcn.com/products/GAPDH-Antibody-60004-1-Ig.htm)、[CST 2118](https://www.cellsignal.cn/products/primary-antibodies/gapdh-14c10-rabbit-monoclonal-antibody/2118) 等通过原厂产品页查看图片。文献核验举例见 [PMC10232729](https://pmc.ncbi.nlm.nih.gov/articles/PMC10232729/)。
- [AF0006 官方检索](https://www.beyotime.com/goods.do?method=search&q=AF0006) 给出 GAPDH。[AB_2715590](https://scicrunch.org/resolver/RRID:AB_2715590) 登记品名相同，但靶点字段写成 GFAP。记录内保留冲突提示，不将该货号归入 GFAP。
- 公开商家搜索覆盖目录外的普通名称和编号。启用私有连接时，实时观测与历史快照分别保存，选型前查阅[证据口径](METHODS.md)。

## 图谱来源与补录

图片署名为 [Human Protein Atlas](https://www.proteinatlas.org/)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 展示。图谱来源的基础论文见 [Uhlén 等，2015](https://doi.org/10.1126/science.1260419) 和 [Thul 等，2017](https://doi.org/10.1126/science.aal3321)。图像、产品及基因链接在抗体详情和导出的 CSV 中提供。截图中展示的 [GAPDH](https://v26.proteinatlas.org/ENSG00000111640-GAPDH/summary/antibody) 包含 HPA061280 的 [ICC 图](https://images.proteinatlas.org/61280/if_selected.jpg)、[IHC 图](https://images.proteinatlas.org/61280/169039_B_8_1_selected.jpg) 和 [WB 图](https://www.proteinatlas.org/images_wb_independent/61280_medium.jpg)。

当前快照取自 HPA v26。从 v24 补录 RRID 时，只有基因、Ensembl 编号、HPA 抗体列、品牌和完整货号都与 v24 一致，且可从注册库独立核对厂商及货号时，才补充编号。保留单独的历史表链接。例见 [GAPDH 历史表](https://v24.proteinatlas.org/ENSG00000111640-GAPDH/summary/antibody) 与 [sc-47724 的登记信息](https://www.antibodyregistry.org/AB_627678)。未用旧版图像和评级覆盖当前图谱。

## 提供方记录

- 以抗体编号、Ensembl 编号、靶点、厂商和全货号核对。附加 31 条原厂资料和 19 条 NCI 记录。分发机构链接与来源页区分。图谱给出的宿主、应用和评级仅对应图谱里的抗体。
- [CPTC-GAPDH-1 验证资料](https://antibodies.cancer.gov/detail/CPTC-GAPDH-1)与 [DSHB 分发记录](https://dshb.biology.uiowa.edu/CPTC-GAPDH-1)分别展示，后者给出 [AB_3662918](https://www.antibodyregistry.org/AB_3662918)。登记单位为 DSHB，原始图谱仍注明 NCI-CPTAC。17 个分发记录与注册库列名和完整货号相符。
- [Atlas Antibodies HPA061280](https://www.atlasantibodies.com/products/primary-antibodies/triple-a-polyclonals/anti-gapdh-antibody-hpa061280/)、[CST E1L3N](https://www.cellsignal.cn/products/primary-antibodies/pd-l1-e1l3n-rabbit-monoclonal-antibody/13684)、[GeneTex HL1041](https://www.genetex.com/Product/Detail/PD-L1-antibody-HL1041/GTX635975)、[Thermo Fisher HECD-1](https://www.thermofisher.com/antibody/product/E-cadherin-Antibody-clone-HECD-1-Monoclonal/13-1700)等可以直接查看产品页。访问厂商原页可能遇到地区跳转或真人验证。
- [Agilent M0851 的包装示例](https://www.agilent.com/store/en_US/Prod-M085129-2/M085129-2)标有具体货号后缀。不能借用该包装的价格为无后缀货号或其他包装报价。仅找到官方说明书时保留 PDF 入口。链接和克隆号在项目内的 `src/ab-providers.js` 可核查。
