# Libra

> 不再为了获取教材而担忧

Libra 是一个基于 **Next.js** 的教材浏览 / 下载站点，同时内置一个 **MCP（Model Context Protocol）服务器**：浏览「国家中小学智慧教育平台」（[basic.smartedu.cn](https://basic.smartedu.cn/)）的教材目录、查看详情和封面；使用自己的平台账号登录后按需下载 PDF；也可以通过 MCP 让 AI 客户端搜索 / 获取 / 下载教材。

## 功能

- **教材目录**：按学段 / 学科 / 年级 / 版本 / 册次筛选，支持关键词搜索
- **教材详情**：封面、标题、版本、出版社等信息
- **封面优化**：`/api/cover` 代理上游封面并用 `sharp` 压缩成 WebP（`w`、`q` 可调），带 CDN 长缓存；CI 会预先构建封面缓存（`scripts/prebuild-covers.mjs` → `public/covers/`）
- **登录**：使用智慧教育平台账号登录（登录握手在浏览器端完成，含图形验证码），凭据保存在 `localStorage` 的 `smartedu_credential`
- **PDF 下载**：`/api/pdf/[id]`，请求头携带 `x-access-token` / `x-mac-key`（下载签名由 `generateNdAuth` 生成）
- **MCP 服务器**：`/mcp`（Streamable HTTP，无状态），工具：
  - `search_textbooks` — 搜索教材
  - `get_textbook` — 教材详情
  - `download_textbook` — 下载教材 PDF（小文件内联 base64）
  
  MCP 鉴权：`Authorization: Bearer <base64(JSON.stringify({access_token, mac_key}))>`（即登录后的凭据）；登录后在「设置 → 实验性功能 → MCP」可以直接复制 server URL 和 header
- **PWA**：manifest + service worker（`public/sw.js`）
- **深色模式**：`next-themes`

## 技术栈

- [Next.js 16](https://nextjs.org/)（App Router）+ React 19 + TypeScript
- Tailwind CSS 4 + [shadcn/ui](https://ui.shadcn.com/)（Base UI）
- `sharp`（封面压缩）、`crypto-js`、`lucide-react`、`driver.js`、`sonner`
- pnpm 10

## 本地开发

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

其他脚本：

```bash
pnpm build      # next build
pnpm start      # next start
pnpm lint       # eslint
node scripts/prebuild-covers.mjs   # 预生成封面缓存（可选，CI 自动执行）
```

> 部署到 Vercel：`.github/workflows/deploy.yml`，push `main` 自动生产部署、PR 生成 preview 并评论链接（需要 `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` / `VERCEL_TOKEN` secrets）。

## 目录 / 路由

| 路径 | 说明 |
|---|---|
| `/` | 教材列表 / 搜索 |
| `/books/[id]` | 教材详情页 |
| `/login` | 登录（浏览器端完成平台握手） |
| `/settings/experimental` | 实验性功能（目前是 MCP 面板） |
| `GET /api/books` | 教材目录：`id`、`q`，或 `stage` / `subject` / `grade` / `publisher` / `volume` / `title` |
| `GET /api/cover?url=&w=&q=` | 封面代理 + WebP 压缩 |
| `GET /api/pdf/[id]` | 下载 PDF（`x-access-token` / `x-mac-key` 头） |
| `POST /api/logout` | 退出登录 |
| `/mcp` | MCP 服务器（Streamable HTTP，POST / GET / DELETE / OPTIONS） |

## MCP 接入示例

登录后把页面上的 URL 和 header 填到 MCP 客户端即可，或手动配置：

```json
{
  "mcpServers": {
    "libra": {
      "type": "http",
      "url": "https://<your-deploy>/mcp",
      "headers": {
        "Authorization": "Bearer <base64({\"access_token\":\"…\",\"mac_key\":\"…\"})>"
      }
    }
  }
}
```

## 免责声明

- 教材和封面等数据来自「国家中小学智慧教育平台」，版权归原权利人所有；本项目只做目录浏览、格式转换与个人下载的转发，不存储或再分发教材内容。
- 使用本项目下载、传播教材内容产生的一切后果由使用者自行承担，请遵守平台条款及相关法律法规。

## License

[AGPL-3.0](./LICENSE)
