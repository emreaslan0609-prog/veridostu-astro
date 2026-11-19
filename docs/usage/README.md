# 使用与部署

本指南介绍 AIGOTOOLS Astro 静态站点的使用与维护。公开页面为英文，包含 221 个工具、38 篇场景指南，以及 547 项已校验的本地图片资源。

## 本地运行

安装 Node.js 22.12 或更高版本及 Bun 1.4.4，在项目根目录执行：

```sh
bun install --frozen-lockfile
bun run dev --host 127.0.0.1 --port 4321
```

打开 http://127.0.0.1:4321 。首次启动会先构建本地搜索索引，等待命令显示开发地址后再访问。修改内容后重新启动开发命令可更新搜索索引。

预览生产输出：

```sh
bun run build
bun run preview --host 127.0.0.1 --port 4321
```

不需要数据库、登录账号或外部服务密钥。不要把其他项目的 `.env.local` 复制过来；它可能改变构建域名等配置。

## 配置

需要自定义时，把 `.env.example` 复制为 `.env` 后编辑。Bun 与 Astro 会加载本地环境文件。

| 变量                  | 默认行为                       | 用途                                                                    |
| --------------------- | ------------------------------ | ----------------------------------------------------------------------- |
| `PUBLIC_SITE_URL`     | `https://example.com`          | canonical、sitemap、结构化数据的站点域名；部署前设置为自己的 HTTPS 域名 |
| `PUBLIC_GA_ID`        | 未设置，统计关闭               | 设置自己的 Google Analytics 标识后启用统计，同时修改隐私说明            |
| `PUBLIC_CDN_BASE_URL` | 未设置，使用 `/content-assets` | 可选图片 CDN 根地址；启用后需自行上传相同目录结构的图片                 |

`PUBLIC_` 配置会进入公开页面，不能存放密钥。R2、截图采集等额外流程不属于普通运行要求。

## 内容目录

| 路径                                     | 内容                                             |
| ---------------------------------------- | ------------------------------------------------ |
| `src/content/tools/<id>/_shared.yml`     | 产品身份、网站、事实、套餐、资源、来源和发布状态 |
| `src/content/tools/<id>/en.yml`          | 英文标题、slug、简介、事实标签、FAQ 等           |
| `src/content/scenarios/<id>/_shared.yml` | 场景分类、关联工具、封面、发布状态               |
| `src/content/scenarios/<id>/en.yml`      | 英文场景正文、结构化内容块、SEO 文案             |
| `src/content/home/en.yml`                | 首页内容和分类配置                               |
| `public/content-assets/`                 | 已下载的原内容库图片，按清单路径保存             |
| `cdn-assets.json`                        | 图片原地址、文件大小和 SHA-256 来源记录          |

稳定 ID 与 URL slug 分开保存。修改 ID 会影响场景引用和关联工具，不能只改文件夹名。修改 slug 会改变公开地址；自行部署后应同步维护原地址的跳转。

## 维护内容

内容命令的结构为 `bun run content <对象> <操作> [参数]`。当前 CLI 没有 `--help` 命令。可先用这些只读操作了解记录：

```sh
bun run content tool show --id claude-5502a6be
bun run content tool production-list
bun run content tool review --id claude-5502a6be
```

维护流程为 `candidate → approved → published`。使用 `tool revise` 或 `scenario revise` 修改内容，会创建新的候选修订并清除旧审批。审批必须对应当前修订号；发布状态不会自动推送 Git 或部署网站。

- `tool create` / `scenario create`：通过 `--input` 读取 JSON 输入创建内容。
- `tool revise` / `scenario revise`：通过 `--id` 与 `--input` 修改内容。
- `tool review` / `scenario review`：检查发布条件。
- `tool approve` / `scenario approve`：通过 `--id` 与 `--input` 保存当前修订的审批记录。
- `tool publish` / `scenario publish`：通过 `--id` 与 `--revision` 发布已审批的修订。
- `tool unpublish` / `scenario unpublish`：撤下公开内容。

输入结构以 `src/domain/tool.ts`、`src/domain/scenario.ts` 和 `src/domain/publication.ts` 为准。审批 JSON 包含 `revision`、`seo`（`status` 与 `rationale`）以及 `independentValue`。现有内容可用于理解字段，但不要复制产品 ID、来源或审批结论来伪造新记录。

生产构建仅展示 `published` 内容；`CONTENT_PREVIEW=true` 可用于本地候选预览。索引资格与发布状态独立，发布不代表搜索引擎必须收录。

图片无需重新上传 R2：现有内容默认从 `public/content-assets/` 读取。新增资源也可以放入 `src/content-assets/` 交给 Astro 处理。旧的 `.githooks/pre-commit` 包含 CDN 上传流程，不要为普通本地编辑启用该旧钩子；如果需要使用它，应先阅读脚本并配置自己的存储账号。

## 静态部署

1. 设置 `PUBLIC_SITE_URL` 为自己的域名，配置品牌、联系信息、条款和隐私页面。
2. 执行下列检查。
3. 把整个 `dist/` 上传到静态托管服务，包括图片、搜索索引和 `_astro/` 文件。
4. 配置无扩展名路由，让 `/tools/data/claude` 能访问对应的 `/tools/data/claude.html`。
5. 验证首页、详情页、搜索、`/sitemap.xml`、`/robots.txt` 和 `/llms.txt`。

```sh
bun run lint
bun run format:check
bun run test
bun run build
```

`public/_headers` 提供支持该文件的托管平台可使用的缓存规则。Cloudflare 示例位于 `wrangler.jsonc`，项目名为占位值，使用前改为自己的项目。CI 只检查代码，不部署。旧的发布脚本属于高级工作流，不是首次部署的必要步骤。

## 常见问题

- **搜索没有新内容**：开发模式重新运行 `bun run dev`；生产环境重新构建并部署整个 `dist/`。
- **图片不显示**：确认复制了 `public/content-assets/`；未迁移图片到自己的 CDN 时，取消 `PUBLIC_CDN_BASE_URL`。
- **详情页刷新 404**：检查托管服务是否支持上述无扩展名 HTML 路由。
- **canonical 仍是 example.com**：设置 `PUBLIC_SITE_URL` 后重新构建，单独修改运行环境不会改写已经生成的 HTML。

## 图片加载

构建和开发启动时，会从本地图片生成 AVIF 卡片封面（480、768、960px）和 64px WebP 图标，保存到自动生成的 `public/content-thumbnails/`。原始图片保持不变；修改原图后会重新生成对应缩略图。配置自己的 CDN 后，卡片使用配置的 CDN 地址。README 截图仍使用 2 倍分辨率、无损 WebP。

## 展示截图

截图放在 `docs/screenshots/`，均来自本站的真实浏览器页面。覆盖全部 10 种公开页面类型，每种都有桌面和手机截图，另含搜索及手机导航状态，共 23 张。截图使用 2 倍像素密度，先捕获 PNG，再以质量 100、无损模式转为 WebP；桌面图片为 2880 × 2000，手机图片为 780 × 1688。中英文 README 均使用桌面端与手机端并排的截图表格，点击缩略图可查看原图。工具详情和指南各展示一篇代表内容，同类内容使用同一页面模板。桌面首页及场景分类展示折叠导航状态，其他桌面页面展示展开导航。重新生成前先运行生产预览，再执行：

```sh
node scripts/capture-docs.mjs
```

默认连接 http://127.0.0.1:4321 ，默认 Chrome 路径为 macOS 安装位置。其他环境设置 `CHROME_PATH`；更改预览地址使用 `DOCS_BASE_URL`。
