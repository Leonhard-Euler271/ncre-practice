# 构建与维护

项目使用 TypeScript、Preact、esbuild、fflate 和 Zod。运行时不需要服务器 API。`docs/index.html` 是 GitHub Pages 的构建产物，请在 `src/` 修改源码。

## 本地开发

推荐 Node.js 22.12 以上和 npm。使用锁文件安装依赖。

```sh
npm ci
npm run dev
```

开发服务器仅监听 [127.0.0.1:4199](http://127.0.0.1:4199/)，也可在 [/ncre-practice/](http://127.0.0.1:4199/ncre-practice/) 验证子路径。修改 `src`、`public` 或 `materials` 后自动重新构建，刷新页面查看。`npm run preview` 可单独预览构建目录。

## 代码与材料

| 位置 | 作用 |
| --- | --- |
| `src/bank/index.ts` | 组卷、科目、索引与答题卡分组 |
| `src/bank/wps*.ts`、`src/bank/embedded*.ts` | 单选、双空及综合题 |
| `src/bank/parser.ts`、`programs.ts` | 选项排列、答案类型和代码空号 |
| `src/bank/archive/` | 题源、逐题推导、题号定位、独立变式与操作步骤 |
| `src/bank/sets/`、`library.ts` | 364 道新增配套练习、22 套组卷与缺项处理 |
| `src/bank/personal.ts`、`src/core/pack.ts` | 本机资料校验、浏览器导入、持久化与隔离 |
| `src/core/compare.ts`、`src/bank/metrics.json` | 文件结构对照及两端共用的检查项 |
| `src/core/print-kit.ts` | 生成无脚本、可切换题面和答案的打印卷 |
| `scripts/companion.py`、`office_source.py`、`study_index.py` | [个人资料整理](COMPANION.md)，独立于公开构建 |
| `src/core/handbook.ts`、`scripts/print-guides.mjs` | 离线 HTML 讲义与 PDF 打印输出 |
| `scripts/sources.mjs` | 从同一题源生成仓库索引与分组 Markdown 题解 |
| `materials/archive.zip` | 历年专题 47 份练习素材、16 份表格公式参考 |
| `src/bank/guide.ts` | 专题讲义和例子 |
| `src/bank/projects.json`、`labs.ts`、`extension.ts` | 项目参数、操作要求、逐项评分和拓展任务 |
| `materials/01` 至 `materials/06` | 各卷原始素材 `start.*` 与参考文件 `example.*` |
| `src/core/` | 判分、学习进度、备份校验、文件检查、实验模型 |
| `src/views/`、`src/styles.css` | 界面、导航、深色模式和小屏样式 |
| `scripts/build.mjs`、`scripts/sw.js` | 网页、单文件离线包、版本化缓存与依赖声明 |
| `tests/` | 题库、学习流程、布局、无障碍扫描、素材与交付测试 |

### 写题与修订

单选题每行按竖线分隔，数据源先写正确选项。程序按科目、卷号和题号固定排列，刷新不会改变答案字母。请勿直接改动已发布题目的 ID 或调换行序，已有答卷使用这些标识。

```text
专题|题干|正确答案|干扰项一|干扰项二|干扰项三|解析
专题|双空题干|第一空提示|答案一|第二空提示|答案二|解析
综合题单空提示|答案|本空推导
```

答案用 `~` 分隔可接受别名。前缀 `#` 表示十进制，`@` 表示十六进制，`!` 表示区分大小写。其他答案匹配时忽略英文字母大小写。代码中的 `{{3}}` 是第 3 空，按 1 起算。代码按文本显示，不执行用户输入。

操作题每一项记录分值、要求、提示与可选的检查规则。增加匹配规则时同步更新 `src/core/inspect.ts`，验证初始文件不会被当作已完成，参考文件可匹配，改动关键字段也能检出。浏览器仅匹配有限的文档结构。图表、排版和动画仍需复核。

修订考试依据可参考[考试大纲目录](https://ncre.neea.edu.cn/html1/report/2412/185-1.htm)、[AAPCS32](https://github.com/ARM-software/abi-aa/blob/main/aapcs32/aapcs32.rst)、[GCC 编译阶段](https://gcc.gnu.org/onlinedocs/gcc/Overall-Options.html)和 [μC/OS-II 内核文档](https://micrium.atlassian.net/wiki/spaces/osiidoc/pages/163854/Kernel%2BStructure)。新增内容应自编或已取得发布许可。若变更题意、分值、题目顺序或备份结构，需设计版本迁移并补充历史数据回归测试。

### 历年题解的维护

在 `src/bank/archive/sources.ts` 记录来源链接、日期口径与局限。新增资料组要同步更新 `archive/index.ts` 的顺序。`author.ts` 将题源答案与自编变式分开解析。选择题行首依次为原编号、专题、考点、原始答案、本站推导，剩余字段是独立变式的题干、选项与解析。可用 `※` 添加核对提示。填空题的两个来源答案分别占一列，综合题逐空写明字段、对照值和推导。

请保留已发布的题目 ID。不同网页转载同一题时补充来源说明。不能确定考试年月时注明实际可核实的日期。来源题号的答案不参与变式计分。增加题目时检查题号、原页答案与推导、自编变式、题源锚点和备份恢复。运行 `npm run pages` 刷新 [索引](SOURCES.md) 和 `docs/answers/`，请勿直接编辑这些生成文件。

### 可选的素材生成

仓库已包含模拟卷的 36 份文件与历年专题的 63 份文件。仅在修改项目数据或模板后，使用独立的 Python 3.11+ 环境运行以下命令。生成器会更新 `materials` 下的同名文件，不要把个人作业保存在这里。

```sh
python -m pip install -r scripts/requirements-materials.txt
python scripts/materials.py
python scripts/archive-materials.py
```

生成器写入固定元数据和工作簿公式缓存。插入图表、批注或字段时，建议额外做办公软件实机预览。v1.0.0 发布前对 36 份文件使用 Microsoft Open XML SDK 的 Office 2019 格式验证器进行了结构检查。v1.1.0 的 63 份专题文件也通过了相同的结构检查。结构校验不涉及最终渲染或放映。

## 测试

公开构建不读取私人题库。`scripts/*-notes.json` 存放配套讲解、复核理由与答题校注，`scripts/page-topics.json` 提供按页编排的检索词。不要把用户文件、题库导出、个人版 HTML、原卷截图或资料绝对路径加入发布资产。分套打印卷由同一个 `printable` 函数组装，构建阶段只访问公开卷。

先关闭占用 4199 端口的本项目开发服务器。若没有可用的浏览器，使用 Playwright 安装 Chromium。Windows 上如已在默认路径安装 Chrome，会优先使用它。可通过环境变量 `BROWSER_CHANNEL` 指定 `chrome` 或 `msedge`。

```sh
npm run check
npx playwright install chromium
npm run test:e2e
```

- `check` 依次做类型检查、Node 单元测试和生产构建。浏览器测试依赖此次生成的离线文件及压缩包。
- `test:e2e` 使用临时浏览器配置，不依赖个人登录态。覆盖本机文件、断网缓存、双科切换、截止交卷、错题重练、备份恢复、WPS 辅助检查、原题对照、变式隔离、历年题解跳转、六种实验、页面宽度和部分 WCAG 自动检查。
- `npm run capture` 将演示截图写至 `artifacts/previews`。若更新 README 图片，选择合适的演示截图复制到 `docs/images`，避免使用个人进度或备份。
- `npm run icons` 从源图标生成网页应用的两个 PNG 图标。`npm run format` 用 Prettier 格式化项目源码。

## 打包与发布

```sh
npm run pages
npm run pdf
```

构建会把网页放到 `dist/`，并把站点文件同步至 `docs/`，更新根目录的第三方声明。GitHub Pages 使用 `main` 分支的 `/docs`。提交时保留 `.nojekyll` 及相对路径。发布前核对 `docs/index.html` 与 `dist/index.html` 的内容一致。

`artifacts/` 内含单文件应用、带讲义、22 份打印卷与说明的离线 ZIP、WPS 分包和 `SHA256SUMS.txt`。可选的 `npm run pdf` 需要 Chrome 或 Playwright Chromium 及中文字体。它把两册 PDF 写入 `output/pdf/`，再复制到 `artifacts/` 并补入校验清单。每次重新构建后，若要发布 PDF，请在最后执行这一命令。更新版本时同步调整 `package.json`、锁文件、设置页和文档链接，测试无误再打标签、上传发布附件。离线 HTML 不会自动迁移学习记录。Windows 可用 `Get-FileHash -Algorithm SHA256 文件路径` 比对下载文件。
