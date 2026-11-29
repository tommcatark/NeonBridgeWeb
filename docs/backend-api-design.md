# NeonBridge 后端接口设计文档

> 面向对象：Java Spring Boot 后端开发
> 版本：v0.4（对应前端 Phase 7，SQL 工作区已改为只读「数据查询」）
> 更新日期：2026-11-15
> 前端仓库：`DataToolWeb`

---

## 1. 文档范围

本文档定义 NeonBridge 前端当前**已对接**的全部后端接口，以及 Phase 4 / Phase 5 的接口规划。

| 分类 | 状态 | 说明 |
| --- | --- | --- |
| 连接管理 | ✅ 前端已对接 | 6 个接口，前端 Mock 已实现，可直接替换 |
| 工作台 Dashboard | ✅ 前端已对接 | 1 个聚合接口 |
| 数据库浏览器 | ✅ 前端已对接 | 2 个元数据接口 |
| 数据查询（原 SQL 工作区） | ✅ 前端已对接 | 1 个**只读**查询接口 |
| 迁移任务 / 监控 / 校验 / 日志 / 设置 | 🕓 规划中 | 见第 9 章，字段可协商，前端尚未对接 |

前端所有请求集中在 `src/services/api/` 目录，页面与组件内没有任何网络请求代码。后端实现完成后，只需修改前端 `.env.local` 即可切换，无需改动业务代码。连接与数据查询两个模块支持单独切换，便于后端接口分批交付。

---

## 2. 通用约定

### 2.1 基础地址

| 项 | 值 |
| --- | --- |
| Base URL | 默认 `/api`，由 `VITE_API_BASE_URL` 注入 |
| 开发环境建议 | Spring Boot `http://localhost:8086`；前端已在 `vite.config.ts` 配置 `/api` → `http://localhost:8086` 代理 |
| 请求超时 | **15 秒**（前端 `AbortController` 强制中断） |
| 字符集 | UTF-8 |

### 2.2 请求格式

- 请求体统一 `Content-Type: application/json`。
- `GET` / `DELETE` 不发送请求体。
- 路径参数中的 `schema`、`table` 名称可能包含大写字母或特殊字符，前端会原样拼接，**后端需按 URL 解码处理，并按 PostgreSQL 标识符规则区分大小写**。

### 2.3 响应格式

**成功响应直接返回业务对象或数组，不使用统一包裹层。** 例如 `GET /api/connections` 直接返回：

```json
[
  { "id": "conn-src-01", "name": "prod-orders-pg", "...": "..." }
]
```

删除成功返回 `204 No Content`，无响应体。

### 2.4 错误约定

前端当前行为：

- 非 2xx：抛出 `ApiError`，提示文案为 `请求失败：{status}`。
- 业务错误（如 SQL 语法错误、对象不存在）应由后端以 **HTTP 200 + 业务状态字段** 返回，前端可在界面内展示详细原因。

约定如下：

| 场景 | HTTP 状态码 | 响应体 |
| --- | --- | --- |
| 参数校验失败 | 400 | `{ "code": "INVALID_ARGUMENT", "message": "端口范围 1-65535" }` |
| 资源不存在 | 404 | `{ "code": "NOT_FOUND", "message": "连接不存在或已被删除" }` |
| 连接凭证/主机不可达（测试接口） | 200 | `ConnectionTestResult.success = false` |
| SQL 语法错误、表不存在 | 200 | `QueryExecution.status = "error"` + `errorMessage` |
| 服务器内部错误 | 500 | `{ "code": "INTERNAL_ERROR", "message": "..." }` |

> 说明：前端暂未解析错误响应体中的 `message`。若希望把后端错误文案直接展示给用户，需要在 `src/services/api/client.ts` 中补充一次解析（属于前端小改动，不影响接口形状）。建议后端仍按上表返回 `code` / `message`，便于后续启用。

### 2.5 数据格式约定

| 类型 | 约定 |
| --- | --- |
| 时间 | ISO 8601 UTC 字符串，含 `Z`，如 `2026-11-14T04:07:39.055Z` |
| 百分比 | `0` ~ `100` 的数值，如 `94.6` 表示 94.6% |
| 进度 | `0` ~ `100` 的整数 |
| 行数 | 整数，可能超过 JS 安全整数范围时返回**字符串**（如 `"1286400"` 不受影响，超过 2^53 用字符串） |
| `bigint` / `numeric` 查询结果 | 建议以字符串返回，避免精度丢失 |
| 空值 | JSON `null`，不要返回空字符串占位 |

### 2.6 认证

前端当前**未携带认证头**。建议后端：

- 开发阶段先允许匿名访问 `/api/**`；
- 生产阶段启用 `Authorization: Bearer <JWT>`，由前端在 `client.ts` 统一注入，接口形状不变。

### 2.7 Mock 开关

```bash
# .env.local
VITE_API_BASE_URL=/api
VITE_USE_MOCK=false
```

`VITE_USE_MOCK=false` 时，前端所有请求走真实 HTTP；其余值均使用前端 Mock 数据，并在界面标注「Mock 数据」。

**模块级开关**（优先于全局开关，未配置时跟随 `VITE_USE_MOCK`）：

```bash
# 只把连接与数据查询切到真实后端，其余模块继续使用 Mock
VITE_USE_MOCK_CONNECTIONS=false
VITE_USE_MOCK_SQL=false
```

| 变量 | 影响 |
| --- | --- |
| `VITE_USE_MOCK_CONNECTIONS` | `/api/connections/**` 相关调用 |
| `VITE_USE_MOCK_SQL` | `/api/sql/execute` |

侧边栏与状态栏会据此显示 `MOCK` / `混合` / `LIVE` 三种数据模式。

---

## 3. 数据字典

### 3.1 枚举

| 枚举 | 取值 | 说明 |
| --- | --- | --- |
| `ConnectionRole` | `source` / `target` | 源库固定为 PostgreSQL，目标库固定为 Neon |
| `ConnectionStatus` | `connected` / `disconnected` / `error` / `testing` | 连接健康状态 |
| `SslMode` | `disable` / `require` / `verify-ca` / `verify-full` | |
| `LifecycleStatus` | `idle` / `pending` / `running` / `success` / `warning` / `failed` / `cancelled` | 任务、校验统一生命周期 |
| `ConstraintType` | `PRIMARY KEY` / `FOREIGN KEY` / `UNIQUE` / `CHECK` | 带空格，前端直接展示 |
| `QueryExecution.status` | `success` / `error` | |

### 3.2 连接对象 `DatabaseConnection`

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | string | ✅ | 后端生成，建议 UUID |
| `name` | string | ✅ | 展示名称，≤ 64 字符 |
| `role` | ConnectionRole | ✅ | |
| `engine` | `postgresql` / `neon` | ✅ | 由 `role` 推导（source→postgresql，target→neon） |
| `host` | string | ✅ | 主机名或 Neon endpoint |
| `port` | number | ✅ | 1 ~ 65535 |
| `database` | string | ✅ | |
| `username` | string | ✅ | |
| `sslMode` | SslMode | ✅ | |
| `status` | ConnectionStatus | ✅ | 新建连接默认 `disconnected` |
| `latencyMs` | number | ❌ | 最近一次测试延迟，未测试时省略 |
| `serverVersion` | string | ❌ | 如 `PostgreSQL 15.6` |
| `lastCheckedAt` | string | ❌ | 最近一次连接测试时间 |
| `createdAt` | string | ✅ | |
| `description` | string | ❌ | ≤ 200 字符 |

**密码永不出现在响应中**，也禁止写入日志。

### 3.3 连接写入对象 `ConnectionDraft`

`name`、`role`、`host`、`port`、`database`、`username`、`password`、`sslMode` 必填，`description` 可选。

> 编辑连接时密码规则：前端不回显密码。**密码传空字符串表示保持原密码不变**；非空则更新。编辑保存后，后端应将 `status` 重置为 `disconnected` 并清空 `latencyMs` / `lastCheckedAt`，因为端点信息可能已变化。

### 3.4 连接测试结果 `ConnectionTestResult`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `success` | boolean | |
| `latencyMs` | number | 握手+认证耗时 |
| `serverVersion` | string? | 成功时返回 |
| `message` | string | 面向用户的中文提示，成功/失败都要有 |
| `mocked` | boolean | **真实后端必须返回 `false`**；前端据此决定是否显示 Mock 标签 |

### 3.5 查询执行结果 `QueryExecution`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `connectionId` | string | 回传请求中的连接 ID（前端会强制覆盖，但建议返回） |
| `status` | `success` / `error` | |
| `durationMs` | number | 服务端实测耗时。**必须是数值**，不要返回 `"38"` 这类字符串（前端会做一次兜底转换） |
| `executedAt` | string | ISO 8601 |
| `affectedRows` | number? | 只读接口不返回；如必须返回，用 `null` 或省略，不要返回空字符串 |
| `result` | QueryResult? | 有结果集时返回 |
| `errorMessage` | string? | `status=error` 时必填，直接展示给用户 |
| `mocked` | boolean | **真实后端必须为 `false`**，建议显式返回 |

`QueryResult`：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `columns` | QueryColumn[] | `{ key, title, dataType }`，`key` 必须唯一，作为前端表格 rowKey 之外的取值键 |
| `rows` | object[] | 每行以 `column.key` 为键；值只能是 string / number / boolean / null |
| `rowCount` | number | 实际返回行数 |
| `truncated` | boolean | 是否因 `maxRows` 被截断 |

> `columns[].key` 重复会导致前端渲染覆盖。若 SQL 中出现同名列（如 `a.id, b.id`），后端应自动追加后缀（`id`、`id_2`）或要求使用别名。

---

## 4. 接口清单

| # | 方法 | 路径 | 用途 |
| --- | --- | --- | --- |
| 1 | GET | `/api/connections` | 连接列表 |
| 2 | POST | `/api/connections` | 新建连接 |
| 3 | PUT | `/api/connections/{id}` | 编辑连接 |
| 4 | DELETE | `/api/connections/{id}` | 删除连接 |
| 5 | POST | `/api/connections/{id}/test` | 测试已保存连接 |
| 6 | POST | `/api/connections/test` | 测试未保存的连接草稿 |
| 7 | GET | `/api/dashboard` | 工作台聚合数据 |
| 8 | GET | `/api/connections/{id}/catalog` | 库对象目录（schema + 表） |
| 9 | GET | `/api/connections/{id}/tables/{schema}/{table}` | 表结构详情 |
| 10 | POST | `/api/sql/execute` | 执行只读查询 |

---

## 5. 连接管理

### 5.1 获取连接列表

```
GET /api/connections
```

响应 `200`：

```json
[
  {
    "id": "conn-src-01",
    "name": "prod-orders-pg",
    "role": "source",
    "engine": "postgresql",
    "host": "pg-orders.internal.example.com",
    "port": 5432,
    "database": "orders",
    "username": "migration_rw",
    "sslMode": "require",
    "status": "connected",
    "latencyMs": 18,
    "serverVersion": "PostgreSQL 15.6",
    "lastCheckedAt": "2026-11-14T03:55:00.000Z",
    "createdAt": "2026-10-19T02:10:00.000Z",
    "description": "订单核心库，全量 + 增量迁移源"
  }
]
```

前端用途：连接管理列表、顶部工具栏「源库 / 目标库」状态、数据库浏览器与数据查询的连接下拉。列表数据量较小，当前不分页；如后续需要分页，请另行约定（涉及前端改造）。

---

### 5.2 新建连接

```
POST /api/connections
```

请求体 `ConnectionDraft`：

```json
{
  "name": "neon-stage",
  "role": "target",
  "host": "ep-xxx.us-east-2.aws.neon.tech",
  "port": 5432,
  "database": "neondb",
  "username": "neondb_owner",
  "password": "********",
  "sslMode": "require",
  "description": "预发验证分支"
}
```

响应 `201`：完整 `DatabaseConnection`，`status` 为 `disconnected`。

校验要求（与前端表单一致，后端需二次校验）：

- `name` 1~64 字符，建议唯一；
- `port` 1~65535；
- `sslMode` 枚举合法；
- 密码只在写入时使用，落库必须加密（如 AES-GCM / KMS），**不得明文存储**。

---

### 5.3 编辑连接

```
PUT /api/connections/{id}
```

请求体同新建。响应 `200`：更新后的 `DatabaseConnection`。

要求：

- `password` 为空字符串时保留原密码；
- 更新成功后 `status` 重置为 `disconnected`，清空 `latencyMs`、`lastCheckedAt`；
- `id` 不存在返回 `404`。

---

### 5.4 删除连接

```
DELETE /api/connections/{id}
```

响应 `204`，无响应体。

要求：前端已做二次确认；后端需处理关联迁移任务的引用（建议存在运行中任务时返回 `409`，并在 `message` 中说明）。

---

### 5.5 测试已保存连接

```
POST /api/connections/{id}/test
```

无请求体。响应 `200` `ConnectionTestResult`。

要求：

- 实际建立 JDBC 连接并执行轻量查询（如 `SELECT version()`）；
- 成功/失败都要更新该连接的 `status`、`latencyMs`、`serverVersion`、`lastCheckedAt`；
- 测试过程超时时间建议 5 秒，避免前端 15 秒超时；
- **`mocked` 必须为 `false`**。

---

### 5.6 测试连接草稿

```
POST /api/connections/test
```

请求体 `ConnectionDraft`。响应 `200` `ConnectionTestResult`。

与 5.5 的区别：不落库、不修改已有连接，仅验证用户当前填写的主机/账号/密码。用于「新建连接」弹窗中的“测试连接”按钮。

---

## 6. 工作台 Dashboard

```
GET /api/dashboard
```

响应 `200`：

```json
{
  "metrics": {
    "totalTasks": 12,
    "runningTasks": 2,
    "successRate": 94.6,
    "totalDataGb": 38.2,
    "weeklyNewTasks": 3,
    "successRateDelta": 1.2,
    "weeklyDataGb": 6.4
  },
  "recentTasks": [
    {
      "id": "task-1001",
      "name": "orders 核心库迁移",
      "status": "running",
      "phase": "数据同步",
      "progress": 68,
      "sourceName": "prod-orders-pg",
      "targetName": "neon-prod",
      "rowsText": "2,418,300 / 3,560,000",
      "updatedAt": "2026-11-14T04:05:00.000Z"
    }
  ],
  "throughput": [
    { "label": "11-08", "rowsPerSecond": 8200, "gigabytes": 3.2 }
  ],
  "statusSlices": [
    { "status": "success", "label": "已完成", "count": 6 }
  ]
}
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `metrics.successRateDelta` | 成功率环比变化（百分点），可为负数 |
| `recentTasks` | 建议返回最近 5~8 条，前端表格按此渲染 |
| `recentTasks.rowsText` | **已格式化的展示文本**，含千分位进度，如 `2,418,300 / 3,560,000` |
| `throughput` | 建议 7 个点，`label` 为 `MM-DD`；`rowsPerSecond` 与 `gigabytes` 同图双轴 |
| `statusSlices` | 环形图数据，`label` 由后端返回中文，前端直接展示 |

> 该接口为聚合接口，建议后端做 5~15 秒缓存，避免每次进入工作台全表统计。

---

## 7. 数据库浏览器

### 7.1 获取对象目录

```
GET /api/connections/{id}/catalog
```

响应 `200`：

```json
{
  "connectionId": "conn-src-01",
  "database": "orders",
  "serverVersion": "PostgreSQL 15.6",
  "schemas": [
    { "name": "public", "tableCount": 5 },
    { "name": "analytics", "tableCount": 2 }
  ],
  "tables": [
    {
      "schema": "public",
      "name": "orders",
      "estimatedRows": 1286400,
      "sizePretty": "412 MB",
      "kind": "table",
      "comment": "订单主表"
    },
    {
      "schema": "analytics",
      "name": "daily_metrics",
      "estimatedRows": 4380,
      "sizePretty": "2 MB",
      "kind": "view",
      "comment": "每日聚合指标视图"
    }
  ]
}
```

要求：

- `schemas` 与 `tables` 均需返回，前端按 `schema` 分组渲染树；
- 视图的 `kind` 为 `view`；
- `estimatedRows` 取 `pg_class.reltuples`（可能为 `-1`，请归零），`sizePretty` 为 `pg_size_pretty(pg_total_relation_size(...))` 的结果；
- 连接不可用时：可返回空数组（前端展示「当前连接暂无对象」），或返回 `503`；
- 建议排除系统 schema（`pg_catalog`、`information_schema`、`pg_toast`），如需展示请另行协商；
- 大库（数千张表）建议后续增加按 schema 懒加载，当前前端一次性加载。

---

### 7.2 获取表详情

```
GET /api/connections/{id}/tables/{schema}/{table}
```

响应 `200`：

```json
{
  "schema": "public",
  "name": "orders",
  "estimatedRows": 1286400,
  "sizePretty": "412 MB",
  "kind": "table",
  "comment": "订单主表",
  "owner": "migration_rw",
  "columns": [
    {
      "name": "id",
      "dataType": "bigint",
      "nullable": false,
      "defaultValue": "nextval('orders_id_seq')",
      "isPrimaryKey": true,
      "comment": "订单 ID"
    },
    {
      "name": "paid_at",
      "dataType": "timestamptz",
      "nullable": true,
      "defaultValue": null,
      "isPrimaryKey": false,
      "comment": "支付时间"
    }
  ],
  "indexes": [
    {
      "name": "idx_orders_customer_id",
      "unique": false,
      "definition": "CREATE INDEX idx_orders_customer_id ON public.orders USING btree (customer_id)"
    }
  ],
  "constraints": [
    { "name": "orders_pkey", "type": "PRIMARY KEY", "definition": "PRIMARY KEY (id)" },
    { "name": "orders_customer_id_fkey", "type": "FOREIGN KEY", "definition": "FOREIGN KEY (customer_id) REFERENCES public.customers(id)" }
  ],
  "ddl": "-- 由 pg_catalog 元数据生成\nCREATE TABLE public.orders (\n    id bigint DEFAULT nextval('orders_id_seq') NOT NULL,\n    ...\n);"
}
```

要求：

- `columns` 按 `attnum` 顺序返回；
- `dataType` 为完整类型字符串，如 `varchar(32)`、`numeric(14,2)`、`timestamptz`；
- `constraints` 覆盖主键、外键、唯一、检查约束；
- `ddl` 为可直接复制执行的建表语句，视图返回 `CREATE OR REPLACE VIEW`；
- 对象不存在返回 `404`，`message` 形如 `对象 public.xxx 不存在`，前端会展示在详情区。

**元数据来源建议（PostgreSQL 系统目录）：**

| 字段 | 来源 |
| --- | --- |
| 表列表、估算行数 | `pg_class` + `pg_namespace` |
| 对象大小 | `pg_total_relation_size` / `pg_size_pretty` |
| 字段与类型 | `pg_attribute` + `format_type(atttypid, atttypmod)` |
| 默认值 | `pg_attrdef` / `pg_get_expr` |
| 字段注释 | `col_description` |
| 索引 | `pg_indexes` / `pg_get_indexdef` |
| 约束 | `pg_constraint` + `pg_get_constraintdef` |

---

## 8. 数据查询（只读）

前端页面已由「SQL 工作区」更名为「数据查询」，定位为**只读查询入口**，不承担数据变更。

```
POST /api/sql/execute
```

请求体：

```json
{
  "connectionId": "conn-src-01",
  "sql": "SELECT id, order_no, status\nFROM public.orders\nORDER BY created_at DESC\nLIMIT 100;",
  "maxRows": 100
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `connectionId` | string | 目标连接 ID |
| `sql` | string | 编辑器全文，**可能包含注释、末尾分号、多行** |
| `maxRows` | number? | 前端可选 50 / 100 / 200 / 500，默认 100；后端必须强制上限（建议 ≤ 1000） |

成功响应（查询）：

```json
{
  "connectionId": "conn-src-01",
  "status": "success",
  "durationMs": 38,
  "executedAt": "2026-11-14T04:07:39.055Z",
  "result": {
    "columns": [
      { "key": "id", "title": "id", "dataType": "bigint" },
      { "key": "order_no", "title": "order_no", "dataType": "varchar(32)" }
    ],
    "rows": [
      { "id": "1284400", "order_no": "SO20260001284400" }
    ],
    "rowCount": 1,
    "truncated": false
  },
  "mocked": false
}
```

只读违规响应（HTTP 仍为 200，`status="error"`）：

```json
{
  "connectionId": "conn-src-01",
  "status": "error",
  "durationMs": 1,
  "executedAt": "2026-11-15T02:46:46.923Z",
  "errorMessage": "当前连接为只读查询模式，仅支持 SELECT / WITH / EXPLAIN / SHOW",
  "mocked": false
}
```

> 也可以返回 `403` + `{ "code": "READ_ONLY_VIOLATION", "message": "..." }`，但前端对非 2xx 只展示 `请求失败：403`。若希望用户看到具体原因，**推荐使用 200 + `status="error"`**。

业务失败响应（HTTP 仍为 200）：

```json
{
  "connectionId": "conn-src-01",
  "status": "error",
  "durationMs": 7,
  "executedAt": "2026-11-14T04:07:39.055Z",
  "errorMessage": "ERROR: relation \"public.missing_table\" does not exist",
  "mocked": false
}
```

实现要求：

1. **前端不直连数据库**，所有 SQL 必须由后端通过 JDBC 执行。
2. **超时约束**：前端请求 15 秒超时，`/sql/execute` 必须在该时间内返回。长查询建议后端设置 `statement_timeout`（如 10 秒），并在 `errorMessage` 中明确「语句超时」。
3. **多语句**：前端发送编辑器全文。建议后端仅执行第一条有效语句（跳过注释），或在后续版本扩展为返回多个结果集（需同步修改前端类型）。
4. **行数上限**：按 `maxRows` 截断，并置 `truncated = true`。
5. **值序列化**：`timestamp` / `date` 输出 ISO 字符串；`jsonb` 输出 JSON 字符串；`bytea` 建议 Base64 字符串；`bigint` / `numeric` 输出字符串防精度丢失。
6. **列名重复**：自动去重 `key`（`id`、`id_2`），`title` 保留原始列名。
7. **只读强制（必须）**：该接口只允许 `SELECT` / `WITH` / `EXPLAIN` / `SHOW` / `VALUES` / `TABLE`。后端应使用只读数据库账号执行，或在事务中执行 `SET TRANSACTION READ ONLY`；检测到写语句或 DDL 时直接返回 `status="error"`，不要下发执行。
   - 前端已在提交前拦截非只读语句并提示，但**前端校验只是交互层约束，不能作为安全边界**：任何调用方都可直接请求该接口。

---

## 9. 后续阶段接口规划（未定稿）

以下接口前端尚未实现，形状可在联调时调整。列出是为了让后端可以提前设计领域模型。

### 9.1 迁移任务

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/api/migrations` | 任务列表，支持 `status`、`keyword`、`page`、`pageSize` |
| POST | `/api/migrations` | 创建任务（源/目标连接、表清单、迁移模式） |
| GET | `/api/migrations/{id}` | 任务详情（含表级进度） |
| POST | `/api/migrations/{id}/start` | 启动 |
| POST | `/api/migrations/{id}/pause` | 暂停 |
| POST | `/api/migrations/{id}/resume` | 恢复 |
| POST | `/api/migrations/{id}/cancel` | 取消 |
| POST | `/api/migrations/{id}/retry` | 失败重试 |
| DELETE | `/api/migrations/{id}` | 删除（需二次确认） |

建议任务状态机：

```
pending → running → success
                 ↘ failed → retry → running
        → paused → running
       任何运行态 → cancelled
       完成但校验有差异 → warning
```

### 9.2 迁移监控

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/api/migrations/{id}/progress` | 轮询进度（百分比、阶段、行数、速度） |
| GET | `/api/migrations/{id}/events` | SSE 实时事件流（推荐，替代轮询） |
| GET | `/api/monitor/overview` | 监控总览指标 |
| GET | `/api/migrations/{id}/logs` | 执行日志，支持 `level`、游标分页 |

> 实时进度建议使用 SSE：事件体为 `{ progress, phase, rowsCopied, rowsTotal, rowsPerSecond, message, status }`。

### 9.3 数据校验

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| POST | `/api/migrations/{id}/validation/run` | 触发校验 |
| GET | `/api/validation/{runId}` | 校验结果（行数比对、主键差异、抽样差异） |

### 9.4 系统设置

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/api/settings` | 获取工作空间设置 |
| PUT | `/api/settings` | 更新默认并发、批量大小、超时等 |

---

## 10. 联调与验收清单

### 10.1 前端切换步骤

```bash
# .env.local
VITE_API_BASE_URL=/api
VITE_USE_MOCK_CONNECTIONS=false
VITE_USE_MOCK_SQL=false
```

```bash
# 启动前端（/api 已由 Vite proxy 转发到 http://localhost:8086）
npm run dev
```

> 若后端端口不是 8086，修改 `vite.config.ts` 中 `server.proxy['/api'].target` 后重启 dev server；或直接设置 `VITE_API_BASE_URL=http://localhost:<port>/api` 并自行处理 CORS。

### 10.2 后端需保证

- [ ] 所有接口返回 `application/json; charset=UTF-8`
- [ ] 全局 CORS 允许前端开发域（或使用 Vite proxy 规避）
- [ ] 密码加密存储，响应与日志中均不出现密码
- [ ] `ConnectionTestResult.mocked`、`QueryExecution.mocked` 固定为 `false`
- [ ] 时间字段统一 ISO 8601 UTC
- [ ] `QueryExecution.durationMs` 为**数值**，`affectedRows` 为数值或 `null`
- [ ] `/sql/execute` 设置语句超时，保证 15 秒内返回
- [ ] `/sql/execute` **强制只读**：拒绝 `INSERT` / `UPDATE` / `DELETE` / DDL 等写语句，返回 `status="error"`
- [ ] 表/字段/索引/约束名称与 PostgreSQL 实际对象一致，不做小写强转
- [ ] 删除连接、删除任务具备引用保护
- [ ] 错误响应包含 `code` 与 `message`

### 10.3 建议联调顺序

1. `GET /connections` → 前端连接列表有数据
2. `POST /connections/{id}/test` → 连接状态、延迟可展示
3. `GET /dashboard` → 工作台统计与图表
4. `GET /connections/{id}/catalog` + `/tables/{schema}/{table}` → 数据库浏览器
5. `POST /sql/execute` → 数据查询的只读查询、错误展示、写语句拒绝
6. 最后再接入迁移任务（Phase 4）

---

## 11. 附：前端类型定义索引

后端联调时可直接对照以下文件：

| 文件 | 内容 |
| --- | --- |
| `src/types/connection.ts` | 连接、连接草稿、测试结果 |
| `src/types/database.ts` | 目录、表、字段、索引、约束 |
| `src/types/sql.ts` | 查询请求、结果集、执行状态 |
| `src/types/dashboard.ts` | 工作台指标、任务摘要、吞吐 |
| `src/types/common.ts` | 生命周期状态枚举 |
| `src/services/api/client.ts` | Base URL、超时、错误处理 |
| `src/services/mock/*` | 各接口的 Mock 实现，可作为返回示例参考 |
