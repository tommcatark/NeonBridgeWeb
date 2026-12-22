# DataToolWeb

这是 NeonBridge 的独立 React 界面。使用 Node.js 22.12 或更新版本和 npm。

## 本地联调

按 DataTool 仓库的 README 启动后端，再在本仓库执行以下命令。

```powershell
npm ci
npm run dev
```

打开 [工作台](http://localhost:5173/)。Vite 默认将 `/api` 转发至 `http://127.0.0.1:8086`。后端根路径返回 404 属于正常情况，可访问 [工作台接口](http://127.0.0.1:8086/api/dashboard) 检查后端。

在「连接管理」添加源库和目标库并测试连接。仅对没有配置 TLS 的本机开发库选择 disable。

## 测试

- `npm run typecheck` 检查 TypeScript 类型。
- `node scripts/check-api.mjs` 通过临时 Vite 服务检查后端的只读接口，需要先启动后端。
- `npm run test:browser` 使用 Playwright 在内存中构建前端并拦截网络请求。测试使用模拟数据，无需启动前端开发服务或后端，不会写入数据库。

安装 npm 依赖后，使用本机 Edge 的 PowerShell 示例为

```powershell
$env:BROWSER_CHANNEL = 'msedge'
npm run test:browser
```

没有 Edge 时，在未设置 `BROWSER_CHANNEL` 的终端运行 `npx playwright install chromium`，再运行 `npm run test:browser`。

## 生产部署

运行 `npm run build` 检查类型并生成 `dist`。单独部署此目录，页面路由回退到 `index.html`，`/api` 请求反向代理到 Spring Boot。跨域部署时，在构建前设置 `VITE_API_BASE_URL`（含 `/api`），并在后端允许前端来源。
