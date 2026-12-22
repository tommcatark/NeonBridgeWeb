# NeonBridge 项目文档

NeonBridge 是面向 PostgreSQL 到 Neon PostgreSQL 场景的数据迁移控制台。目前可通过真实接口管理数据库连接、浏览数据库对象、执行 SQL、运行和监控全量迁移、校验数据、查看执行日志和管理系统设置。

## 项目位置与架构

| 部分 | 目录 | 技术与职责 |
| --- | --- | --- |
| 前端 | `DataToolWeb` | React 19、TypeScript、Vite、Ant Design。React Router 管理路由，TanStack Query 管理服务端状态，Zustand 管理客户端状态，Monaco 和 ECharts 分别用于 SQL 编辑和图表 |
| 后端 | `DataTool` | Java 17、Spring Boot 3.2.5、Maven。通过 JDBC 访问数据库，HikariCP 管理连接池，Flyway 管理元数据库表结构 |
| 元数据库 | 默认 `127.0.0.1:5432/neonbridge_meta` | PostgreSQL，保存连接配置和迁移任务相关元数据 |
| 源库与目标库 | 通过连接管理页面配置 | 后端使用保存的连接配置访问业务数据库 |

开发环境的数据路径是浏览器 → Vite（5173）→ `/api` 代理 → Spring Boot（8086）→ 元数据库或选定的业务数据库。操作界面由 DataToolWeb 单独提供。8086 端口的根路径返回 404，后端状态可以通过 /api/dashboard 确认。

## 本地启动与联调

### 1. 启动后端

准备 JDK 17、Maven 和可访问的 PostgreSQL 实例。先创建空的 `neonbridge_meta` 数据库，并确保使用的账号有权在其中创建表。Flyway 在应用启动时执行 `src/main/resources/db/migration` 下的脚本。

在 PowerShell 中执行以下命令。密码和应用密钥通过环境变量传入，示例值需替换为本地配置。

```powershell
Set-Location 'D:\codex\2026-09-29\codex-x20\DataTool'
$env:NEONBRIDGE_META_DB_HOST = '127.0.0.1'
$env:NEONBRIDGE_META_DB_PORT = '5432'
$env:NEONBRIDGE_META_DB_NAME = 'neonbridge_meta'
$env:NEONBRIDGE_META_DB_USERNAME = 'postgres'
$env:NEONBRIDGE_META_DB_PASSWORD = '<元数据库密码>'
$env:NEONBRIDGE_SECRET_KEY = '<应用密钥>'
mvn clean spring-boot:run
```

应用密钥用于保护保存的数据库连接密码。使用已有元数据库时，沿用原有应用密钥。元库参数以 `src/main/resources/application.yml` 为准。

### 2. 启动前端

准备 Node.js 和 npm。首次安装依赖时运行 `npm.cmd ci`。

```powershell
Set-Location 'D:\codex\2026-09-29\codex-x20\DataToolWeb'
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --strictPort
```

打开 [前端首页](http://127.0.0.1:5173/)。该命令把开发服务器绑定到本机 IPv4 地址，并在 5173 被占用时直接报错。开发代理由 `vite.config.ts` 配置，默认将 `/api` 转发到 `http://127.0.0.1:8086`。

### 3. 验证链路

开发环境默认使用 `/api`，无需设置模拟数据开关。若修改了 `VITE_API_BASE_URL`，请重启 Vite。

```powershell
curl.exe -i http://127.0.0.1:5173/
curl.exe -i http://127.0.0.1:8086/api/connections
curl.exe -i http://127.0.0.1:5173/api/connections
```

首页应返回 HTML，两个连接列表请求应返回 JSON。在界面中测试并保存数据库连接，再打开数据库浏览页查看对象，或在 SQL 工作台执行 `SELECT 1 AS ok`。首页可访问而接口超时时，先检查后端启动日志和元数据库连通性。如果后端直连成功而代理请求失败，检查 Vite 实际端口与 `VITE_API_BASE_URL`。

## 功能与接口状态

| 页面 | 后端接口或当前状态 |
| --- | --- |
| 仪表盘 `/` | `GET /api/dashboard` |
| 连接管理 `/connections` | `GET /api/connections` 列表，`POST /api/connections` 新建，`PUT /api/connections/{id}` 更新，`DELETE /api/connections/{id}` 删除 |
| 连接测试 | `POST /api/connections/test` 测试表单配置，`POST /api/connections/{id}/test` 测试已保存连接 |
| 数据库浏览 `/browser` | `GET /api/connections/{id}/catalog` 查看目录，`GET /api/connections/{id}/tables/{schema}/{table}` 查看表详情 |
| SQL 工作台 `/sql` | `POST /api/sql/execute`，请求包含 `connectionId`、`sql` 和可选的 `maxRows` |
| 数据操作 `/data-operations` | 拖入「执行 SQL」组件，选择数据源并保存。支持将 PostgreSQL SQL 整段发送或逐条执行，控制台显示执行结果和少量查询结果预览 |
| 迁移任务 `/migrations` | 提供任务管理和 `POST /api/migrations/{id}/{action}`，支持启动、暂停、恢复、取消和重试。多选后支持批量执行、保存组合和批量删除，已排队、运行和暂停的任务不可选 |
| 监控 `/monitor` | `GET /api/monitor/overview` 提供真实任务概览，任务详情提供表级提交记录、写入速率和运行结果。V6 脚本为新提交的表记录采样 |
| 校验 `/validation` | 对迁移任务的所选表执行真实只读校验，支持行数、主键、抽样、校验和及全量模式。V7 保存运行状态和结果 |
| 日志 `/logs` | `GET /api/logs` 查询迁移、校验和 SQL 执行记录，可按级别、任务和关键词筛选。V8 新增日志存储 |
| 设置 `/settings` | `GET/PUT /api/settings` 读取和保存工作空间名称、新任务默认批大小、数据查询超时和可选日志保留周期。V9 新增设置存储 |

接口字段和后续规划见 [后端接口设计](./backend-api-design.md)。联调时以当前 Java 控制器和 DTO 为准。

### 执行全量迁移

在任务详情中启动迁移。后台按表串行复制，每张表单独提交。目标表和所需索引应提前创建，源表和目标表需同名且列类型兼容。目标账号需要读写 `public._neonbridge_migration_commits` 的权限。执行器会在首次运行时创建该表，目标账号没有建表权限时需提前由管理员创建并授权。

暂停会等待当前表提交，恢复继续未完成的表。取消会尽快回滚尚未提交的表，已经提交的表会保留。重试会核对目标库的提交记录并跳过已完成的表。在任务表格上方查看批次进度，点击任务名查看具体进度和日志。

## 代码导航

| 查找内容 | 位置 |
| --- | --- |
| 前端路由和页面 | `DataToolWeb/src/router/index.tsx`、`src/pages/` |
| 前端 HTTP 客户端、模块 API、浏览器测试 | `DataToolWeb/src/services/api/client.ts`、`src/services/api/`、`scripts/console.test.mjs` |
| 后端入口及基础配置 | `DataTool/src/main/java/com/neonbridge/NeonBridgeApplication.java`、同包下 `config/` |
| 后端业务模块 | `com.neonbridge` 下的 `connection/`、`catalog/`、`sql/`、`dashboard/`、`migration/` |
| 后端配置和数据库版本脚本 | `DataTool/src/main/resources/application.yml`、`db/migration/` |

Flyway 的 V1 脚本建立连接和迁移任务表，V2 加入迁移对象、字段映射和运行记录表，V16 加入任务组合、批次顺序和失败停止机制。

## 构建

浏览器测试在 DataToolWeb 执行 `npm.cmd run test:browser`，使用模拟接口。浏览器安装方式见 [前端 README](../README.md)。前端执行 `npm.cmd run typecheck` 检查类型，执行 `npm.cmd run build` 生成 `dist/`，也可以执行 `npm.cmd run preview` 预览构建结果。生产环境使用同源网关转发 `/api`，或在构建时用 `VITE_API_BASE_URL` 指定 API 地址。静态站点需为前端路由配置回退到 `index.html`。

后端在 `DataTool` 目录执行 `mvn clean package`，构建产物位于 `target/`。启动命令为 `java -jar target/neonbridge-datatool-0.0.1-SNAPSHOT.jar`，运行时仍需提供元数据库和应用密钥配置。

## 批量迁移

在「迁移任务」选中多个可操作任务，点击「批量执行」，检查自动排序和写入风险后确认。父表优先，其余按创建时间排序，不能手动拖拽。自定义清洗 SQL 的依赖需要人工核对。后端会逐个执行，失败或取消后停止，已成功的任务不会回滚。

常用选择可以「保存组合」。选择已保存的组合并点击「执行组合」，系统会按各任务最新配置重新预览。若组合里的任务已删除，请重新选择并保存。删除组合会保留任务，批量删除任务会移除执行历史并保留目标库业务数据。

前端通过 `/api/migration-batches` 查询组合和批次、提交执行。子路径 `/preview` 预览顺序，`/delete` 批量删除任务，`/groups` 保存组合，`/groups/{id}` 删除组合。
