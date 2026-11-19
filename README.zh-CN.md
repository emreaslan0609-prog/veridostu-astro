<div align="center">
<h1 align="center">
  <img src="public/aigotools-logo.svg" alt="AIGOTOOLS Logo" width="40" height="40" align="top" /> AIGOTOOLS Astro
</h1>

<p align="center">
  <a href="docs/screenshots/home-desktop.webp">
    <img src="docs/screenshots/home-desktop.webp" alt="AIGOTOOLS 首页" width="500" />
  </a>
</p>
</div>

[English](README.md) · 简体中文

基于 Astro 的 AI 工具与场景指南目录，自带内容库、本地图片和 Pagefind 站内搜索。

**221 个工具 · 38 篇指南 · 547 项图片 · 无需数据库**

[核心功能](#核心功能) · [性能与 SEO](#性能与-seo) · [快速开始](#快速开始) · [页面预览](#页面预览) · [使用文档](docs/usage/README.md)

## 核心功能

### 1. 自带工具、指南和图片

内置 221 个已发布工具、38 篇场景指南和 547 项图片资源。工具与指南包含正文、来源链接、稳定 ID、关联关系和发布状态，可以直接修改和扩充。内容 CLI 支持修订、审批与发布，文件变更可通过 Git 追踪。图片保存在本地并经过 SHA-256 校验，启动网站前不用配置 CDN 或图片存储。

### 2. 按任务寻找工具

用户可以按分类浏览工具，也可以先读场景指南，了解完成任务所需的工具、使用方式和局限。指南与工具详情互相链接，读者可以从操作步骤查看产品信息，也可以从工具详情找到相关用法。桌面使用侧边导航，手机使用抽屉导航，列表与详情页适配不同屏幕。

### 3. 构建后即可静态部署

Astro 在构建时生成静态页面，网站运行不依赖数据库、账户系统或 API 密钥。将 `dist/` 上传至静态托管平台，配置好 URL 路由即可发布。更新内容时修改文件并重新构建，无需维护常驻应用服务。仓库附有 Cloudflare 静态资源部署配置示例。

### 4. 在浏览器里搜索全文

Pagefind 在构建时生成索引，用户在浏览器中搜索工具与指南，桌面和手机共用同一搜索入口。无需单独部署搜索服务或接入付费搜索 API；内容修改后，重新构建即可更新索引。

### 5. 自带 SEO 配置与检查

页面包含 canonical、结构化数据和社交分享元数据，构建时生成 sitemap、robots.txt 和 llms.txt。工具、分类和指南各有独立地址；设置 `PUBLIC_SITE_URL` 后，生成的链接会使用你的域名。发布前可运行 SEO 检查，查找元数据和页面结构中的问题。

## 性能与 SEO

2026-11-19 使用 Lighthouse 13.5.0 测试本地生产预览首页，手机和桌面各运行一次。下表为本地实验室数据，不是线上 PageSpeed Insights 分数或真实用户 Core Web Vitals 数据。

| 指标                      | 手机      | 桌面      |
| ------------------------- | --------- | --------- |
| 性能 / Performance        | 100 / 100 | 100 / 100 |
| 无障碍 / Accessibility    | 100 / 100 | 100 / 100 |
| 最佳实践 / Best Practices | 100 / 100 | 100 / 100 |
| SEO                       | 100 / 100 | 100 / 100 |
| FCP                       | 1.4 s     | 0.4 s     |
| LCP                       | 1.7 s     | 0.4 s     |
| Speed Index               | 1.4 s     | 0.4 s     |
| TBT                       | 0 ms      | 0 ms      |
| CLS                       | 0.005     | 0.003     |

全站 SEO 检查通过：检查 289 页，跳过 259 个跳转入口。该检查验证项目定义的页面规则，不代表搜索排名。部署后的网络、主机和统计脚本会影响性能，分数可能随环境和测试轮次变化。

[测试条件与复测方法](docs/performance/README.md) · [测量数据](docs/performance/homepage-lighthouse.json)

## 快速开始

需要 Node.js 22.12+ 与 Bun 1.4.4，在项目根目录执行：

```sh
bun install --frozen-lockfile
bun run dev --host 127.0.0.1 --port 4321
```

打开 http://127.0.0.1:4321 。首次启动会先构建搜索索引。

```sh
bun run build
bun run preview --host 127.0.0.1 --port 4321
```

默认站点地址为 `https://example.com`。部署前设置自己的 `PUBLIC_SITE_URL`，重新构建并上传整个 `dist/`。统计默认关闭；配置说明见 `.env.example`。

## 页面预览

全部 10 种公开页面类型，以及搜索和手机导航状态，共 23 张截图。工具详情与指南各展示一篇代表内容。图片为 2 倍分辨率的无损 WebP，点击缩略图可查看原图。

| 页面                                                                  | 桌面端                                                                                                                                                         | 手机端                                                                                                                                                       |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **首页**<br><code>/</code>                                            | <a href="docs/screenshots/home-desktop.webp"><img src="docs/screenshots/home-desktop.webp" alt="首页（桌面）" width="560" /></a>                               | <a href="docs/screenshots/home-mobile.webp"><img src="docs/screenshots/home-mobile.webp" alt="首页（手机）" width="156" /></a>                               |
| **工具列表**<br><code>/tools</code>                                   | <a href="docs/screenshots/tools-desktop.webp"><img src="docs/screenshots/tools-desktop.webp" alt="工具列表（桌面）" width="560" /></a>                         | <a href="docs/screenshots/tools-mobile.webp"><img src="docs/screenshots/tools-mobile.webp" alt="工具列表（手机）" width="156" /></a>                         |
| **工具分类**<br><code>/tools/data</code>                              | <a href="docs/screenshots/tool-category-desktop.webp"><img src="docs/screenshots/tool-category-desktop.webp" alt="工具分类（桌面）" width="560" /></a>         | <a href="docs/screenshots/tool-category-mobile.webp"><img src="docs/screenshots/tool-category-mobile.webp" alt="工具分类（手机）" width="156" /></a>         |
| **场景分类**<br><code>/scenarios/productivity</code>                  | <a href="docs/screenshots/scenario-category-desktop.webp"><img src="docs/screenshots/scenario-category-desktop.webp" alt="场景分类（桌面）" width="560" /></a> | <a href="docs/screenshots/scenario-category-mobile.webp"><img src="docs/screenshots/scenario-category-mobile.webp" alt="场景分类（手机）" width="156" /></a> |
| **工具详情**<br><code>/tools/data/claude</code>                       | <a href="docs/screenshots/tool-desktop.webp"><img src="docs/screenshots/tool-desktop.webp" alt="工具详情（桌面）" width="560" /></a>                           | <a href="docs/screenshots/tool-mobile.webp"><img src="docs/screenshots/tool-mobile.webp" alt="工具详情（手机）" width="156" /></a>                           |
| **场景指南**<br><code>/scenarios/productivity/ai-meeting-notes</code> | <a href="docs/screenshots/guide-desktop.webp"><img src="docs/screenshots/guide-desktop.webp" alt="场景指南（桌面）" width="560" /></a>                         | <a href="docs/screenshots/guide-mobile.webp"><img src="docs/screenshots/guide-mobile.webp" alt="场景指南（手机）" width="156" /></a>                         |
| **关于我们**<br><code>/about</code>                                   | <a href="docs/screenshots/about-desktop.webp"><img src="docs/screenshots/about-desktop.webp" alt="关于我们（桌面）" width="560" /></a>                         | <a href="docs/screenshots/about-mobile.webp"><img src="docs/screenshots/about-mobile.webp" alt="关于我们（手机）" width="156" /></a>                         |
| **联系我们**<br><code>/contact</code>                                 | <a href="docs/screenshots/contact-desktop.webp"><img src="docs/screenshots/contact-desktop.webp" alt="联系我们（桌面）" width="560" /></a>                     | <a href="docs/screenshots/contact-mobile.webp"><img src="docs/screenshots/contact-mobile.webp" alt="联系我们（手机）" width="156" /></a>                     |
| **隐私说明**<br><code>/privacy</code>                                 | <a href="docs/screenshots/privacy-desktop.webp"><img src="docs/screenshots/privacy-desktop.webp" alt="隐私说明（桌面）" width="560" /></a>                     | <a href="docs/screenshots/privacy-mobile.webp"><img src="docs/screenshots/privacy-mobile.webp" alt="隐私说明（手机）" width="156" /></a>                     |
| **使用条款**<br><code>/terms</code>                                   | <a href="docs/screenshots/terms-desktop.webp"><img src="docs/screenshots/terms-desktop.webp" alt="使用条款（桌面）" width="560" /></a>                         | <a href="docs/screenshots/terms-mobile.webp"><img src="docs/screenshots/terms-mobile.webp" alt="使用条款（手机）" width="156" /></a>                         |
| **搜索**                                                              | <a href="docs/screenshots/search-desktop.webp"><img src="docs/screenshots/search-desktop.webp" alt="搜索（桌面）" width="560" /></a>                           | <a href="docs/screenshots/search-mobile.webp"><img src="docs/screenshots/search-mobile.webp" alt="搜索（手机）" width="156" /></a>                           |
| **手机导航**                                                          | —                                                                                                                                                              | <a href="docs/screenshots/navigation-mobile.webp"><img src="docs/screenshots/navigation-mobile.webp" alt="手机导航" width="156" /></a>                       |

[截图重新生成方法](docs/usage/README.md#展示截图)

## 文档与检查

- [使用、配置、内容维护、部署与常见问题](docs/usage/README.md)
- [第三方素材说明](THIRD_PARTY_NOTICES.md)
- [MIT 许可证](LICENSE)

```sh
bun run lint
bun run format:check
bun run test
bun run build
```

## 许可证

代码与 AIGOTOOLS 原创正文采用 [MIT 许可证](LICENSE)。第三方 Logo、截图、引文和字体保留各自权利；AIGOTOOLS 商标与品牌素材不包含在 MIT 授权范围内。详见[第三方素材说明](THIRD_PARTY_NOTICES.md)。

## 支持项目

如果 AIGOTOOLS 对你有帮助，欢迎[请我喝杯咖啡](https://buy.stripe.com/6oU4gydGa7DybXSavFb3q00)，支持项目开发与维护。通过 Stripe 一次性赞助，建议金额为 5 美元，也可以自行修改金额。
