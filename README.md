# NeonBridgeWeb
一个基于java实现的数据迁移处理的工具前端

## 本地联调

启动 NeonBridge 后端，再运行 npm ci 和 npm run dev。访问 http://localhost:5173 。开发服务器将 /api 转发至 http://127.0.0.1:8086 ，无需配置模拟数据开关。连接管理中分别添加源库、目标库并测试，选择默认连接后即可在迁移向导中选表。仅对没有配置 TLS 的本机开发库选择 disable。

生产部署请将 /api 反向代理到后端，或构建前设置 VITE_API_BASE_URL（含 /api），并在后端允许前端来源。运行 npm run build 验证类型并打包。

后端运行后执行 node scripts/check-api.mjs，可通过临时 Vite 服务检查各模块的只读接口。
