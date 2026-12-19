# 试剂仓库 · Reagent Warehouse

在 DeepSeek Harness 里按靶点找抗体，核对验证图和使用文献，再按货号与包装比较国内公开报价。

[下载 v0.5.3 安装包](https://github.com/gugewang76-ops/dsh-reagentlens/releases/download/v0.5.3/dsh-reagentlens-0.5.3.tgz) · [版本与校验值](https://github.com/gugewang76-ops/dsh-reagentlens/releases/tag/v0.5.3) · [证据口径](docs/METHODS.md) · [数据与隐私](PRIVACY.md) · [English](#english)

## 第一次使用

打开左侧的 **试剂仓库**，在 **抗体专区** 输入 `TOMM20`。也可以输入它的别名 `TOM20`、UniProt 编号 `Q15388` 或 Ensembl 编号 `ENSG00000173726`。输入 `CD16` 时，先在候选中选定所指的基因。

**只输入公开检索词。** 抗体专区默认在停止输入约 1.25 秒后联网。取消「输入后自动联网」即可改为手动提交。检索公开抗体目录无需模型密钥，使用私有历史记录需另外配置服务器。

![抗体专区按靶点汇总候选，右侧展示应用、验证图与引用](assets/antibodies.png)

图谱示例来自 [Human Protein Atlas · GAPDH](https://www.proteinatlas.org/ENSG00000111640-GAPDH/summary/antibody)，适用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。[来源与署名](NOTICE.md)

### 怎样挑一支抗体

1. **确认靶点和货号。** 可用蛋白名、常见标识符、克隆号、RRID 或品牌加货号。随包的人类基因索引只用于识别靶点。商家目录、已验证的应用、引用与库存各自核实。
2. **筛选证据。** 在反应物种、宿主和应用中缩小范围，选 2 至 4 支并排对比。点开原厂图册、验证图片或论文查看原始来源。原厂标注的引用数量、图谱列出的文献和已按货号核对的原文分别显示。
3. **查看覆盖范围。** 先显示内置或缓存的结果，再补充公开数据。展开「来源与覆盖范围」查看各来源是否完成。若有剩余候选，可继续查询更多货号。网页访问失败、登录限制或未命中都会造成缺项。
4. **核价或导出。** 打开同一货号的国内采购信息，核对包装、标价时间、库存和交期。可按支刷新或导出 CSV。历史价只用于回看。

### 国内采购

在 **查试剂** 输入 `23225` 查看带日期的报价示例，也可输入其他常规试剂名、货号或 CAS 号联网查询。相同品牌、货号、包装、交易市场和核对日期的公开人民币报价才进入同组比较。协议价、登录价和需询价的情况单列。原厂列名、商家自述和平台入口分开显示。报价不含未披露的税运条件，签约前请向商家核实。

![按相同包装比较公开人民币标价并查看渠道及报价来源](assets/procurement.png)

### 实验设计与材料清单

在 **实验设计** 选择常规低风险分析目标，查看文献线索和材料列表。点击材料名可回到试剂查询。可选的模型综合交给当前 DSH 模型完成。仅用于科研资料检索及选型，请遵守所在机构的审核要求。

![常规分析目标、材料清单与试剂查询入口](assets/materials.png)

## 安装和升级

推荐使用兼容的 DSH 0.3 系列，声明范围为 `>=0.3.0-rc.3 <0.4.0`。发行包已包含前端，无安装脚本或额外运行期依赖。命令行安装到已有配置时，将下方的 `desktop` 换成所用的 profile 名称。

```sh
dsh plugin --profile desktop add https://github.com/gugewang76-ops/dsh-reagentlens/releases/download/v0.5.3/dsh-reagentlens-0.5.3.tgz
```

也可下载上方的 `.tgz` 文件，在存放目录执行 `dsh plugin --profile desktop add ./dsh-reagentlens-0.5.3.tgz`。本地文件安装后请保留原路径。安装或升级后如果侧栏暂未刷新，保存正在编辑的内容，再完整退出并重新打开 DSH。卸载命令为 `dsh plugin --profile desktop remove dsh-reagentlens`。

## 网络、费用与记录

- 公开目录、图谱、直连商品页与文献查询直接访问来源。网页和图片提供方会接收到相应请求。不要输入样本编号、个人资料或未公开课题。详见[数据与隐私](PRIVACY.md)及[来源清单](docs/catalog.md)。
- 自动抗体查询不调用模型。通用试剂查询勾选「报价不足时扩展搜索」后，可能使用一次 DSH 搜索。模型综合和深入调研可能产生账户费用。插件不会自动联系销售人员、下单或付款。
- 默认没有归档服务器。仅当 DSH 主机上已存在主动启用的 `~/.dsh/reagent-warehouse/connection.json` 时，插件才通过本机 OpenSSH 别名连接指定服务器。可选的服务端源码在仓库的 `server/` 目录，需要自行部署。没有私有库时可以照常检索和手动导出。
- 连接启用后，结构化查询记录保存在指定账户的 SQLite 数据库。通信失败时，待同步记录暂存在 DSH 主机的 `~/.dsh/reagent-warehouse/pending/`。卸载插件不会删除这些记录。[部署与管理](docs/METHODS.md#私有归档部署)

## 开发与验证

使用 Node.js 24 和 pnpm 11，在源码根目录运行以下命令。打包校验会检查文件清单，并逐项比较归档内容和源码。

```sh
pnpm install --frozen-lockfile
npm run packaging
```

Linux 下可使用本机 Chrome 和已安装的 DSH 进行隔离测试。以下三条命令依次验证预览页、失败重试和 DSH Web 的安装及卸载。最后一条使用模拟模型服务，如需同时查公开商家和论文可另加 `LIVE_PAPERS=1`。

```sh
node scripts/e2e.mjs
node scripts/retry-test.mjs
DSH_MODULES=/absolute/path/to/node_modules MOCK_PROVIDER=1 npm run host
```

## English

Reagent Warehouse is a Chinese-language plugin for DeepSeek Harness. Search research antibodies by target, clone, RRID or catalog number. Compare validation images, product references and public offers from suppliers in China. The materials list links back to reagent search.

Install the [prebuilt release](https://github.com/gugewang76-ops/dsh-reagentlens/releases/download/v0.5.3/dsh-reagentlens-0.5.3.tgz) with the command above. Open **试剂仓库** in the sidebar and try `TOMM20`. Automatic antibody search sends the public query to external sources after a short pause. Uncheck **输入后自动联网** for manual searches. Standard antibody lookup needs no model key. Optional DSH search and model features may incur charges. Private archiving requires separate, explicit local configuration.

[Usage terms](LICENSE) · [Source credits](NOTICE.md) · [Privacy](PRIVACY.md) · [Report an issue](https://github.com/gugewang76-ops/dsh-reagentlens/issues)

提交问题时请隐去私人查询内容、连接信息、密钥与登录链接。
