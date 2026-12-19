# 试剂仓库的资料来源与署名

## 命名和验证图谱

- 人类基因命名来自 [HUGO Gene Nomenclature Committee](https://www.genenames.org/)（HGNC，RRID:SCR_002827），按 [CC0](https://www.genenames.org/about/license/) 提供。插件从完整表筛出获准的人类蛋白编码基因，并将符号、别名与交叉编号整理为检索索引。`src/ab-genes.json` 记录来源、处理日期和原表的 SHA-256，重建脚本见 `scripts/gene-index.py`。
- 图谱记录及标有 HPA 的图像来自 [Human Protein Atlas](https://www.proteinatlas.org/)，其数据库中适用的部分按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。详见 [HPA 的许可和引用说明](https://www.proteinatlas.org/about/licence)。字段经筛选、归类和中文标注，页面按显示尺寸缩放图片。每张图的原始资料入口随记录显示，导出时也保留。图谱中的第三方资料仍有各自的使用条件。
- 图谱研究包括 [Uhlén 等，Science 2015](https://doi.org/10.1126/science.1260419) 和 [Thul 等，Science 2017](https://doi.org/10.1126/science.aal3321)。抗体面板默认示例取自 [GAPDH 图谱](https://www.proteinatlas.org/ENSG00000111640-GAPDH/summary/antibody)，含 HPA061280。图谱研究与具体货号的使用文献分别标注。
- 其他标识与题录来源包括 [UniProt](https://www.uniprot.org/)、[RRID](https://scicrunch.org/resources)、[Europe PMC](https://europepmc.org/) 和 [NCBI](https://www.ncbi.nlm.nih.gov/)。文章内容和图片归各自权利人。请按来源要求引用。

## 商业资料和界面

产品名称、货号、标价、企业业务联系方式及经销范围依据[公开目录](docs/catalog.md)整理。目录中的快照含核对日期，实时结果附对应来源。厂商图册按需访问原网站，安装包不附带原厂图片文件或论文全文。品牌标志、商标、原厂图片和网页材料归各自权利人。列出商品与渠道不代表与相关企业存在隶属、授权或推荐关系。

插件前端使用 DSH 宿主提供的 React。开发与浏览器测试依赖列于 `package.json` 和 `pnpm-lock.yaml`。自行构建的独立预览页随附 React、React DOM 和 Scheduler 的许可。DSH 主机、浏览器与开发工具不随插件安装包分发。

## Attribution

Human gene symbols and cross-references are derived from HGNC (CC0). Atlas entries and labeled images are from the Human Protein Atlas (CC BY 4.0 where applicable). The plugin selects fields, translates labels and resizes displayed images. Source links are included with the records. Manufacturer materials and article content remain subject to the applicable third-party terms.
