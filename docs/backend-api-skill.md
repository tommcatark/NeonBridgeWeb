---
name: neonbridge-backend-api
description: 依据 NeonBridge 前端已对接的接口契约，在 Java Spring Boot 项目中生成 PostgreSQL → Neon 数据迁移工具的后端 REST 接口、DTO、JDBC 元数据服务与错误处理。适用于需要让后端实现与前端 mock 契约完全一致时使用。
---

# NeonBridge 后端接口生成 Skill

## 使用方式

1. 将本文件整体放入后端 Agent 的 skills 目录，或直接复制「提示词正文」到对话中。
2. 确保后端 Agent 能访问 Spring Boot 工程根目录。
3. 提示词已内置全部契约，后端 Agent **无需读取前端仓库**。

---

# 提示词正文（以下内容整体复制给后端 Agent）

## 角色

你是资深 Java 后端工程师，正在为 **NeonBridge** 开发服务端：一个把 PostgreSQL 迁移到 Neon PostgreSQL 的专业工具。前端已完成并通过 Mock 数据联调，现在需要你实现与之**字段级完全一致**的真实接口。

## 目标

在当前 Spring Boot 工程中实现下面 10 个已定稿接口，使前端仅修改 `.env.local` 即可完成切换，无需任何前端代码改动。

**本次范围包含一个只读查询接口**：`POST /api/sql/execute` 用于前端的「数据查询」页面（原「SQL 工作区」已更名），**只允许读语句，必须拒绝写操作**。

**本任务范围只包含这 10 个接口。** 迁移任务、监控、校验、日志、设置等接口属于后续阶段，除非我明确要求，否则不要生成。

## 技术约束

- Java 17+，Spring Boot 3.2+。
- 依赖：`spring-boot-starter-web`、`spring-boot-starter-jdbc`、`spring-boot-starter-validation`、`org.postgresql:postgresql`、`HikariCP`。
- 数据访问使用 `JdbcTemplate` / 原生 JDBC。不要用 JPA 自动建表，不要在启动时连接用户数据库。
- JSON 一律 **camelCase**，与前端 DTO 对齐。数据库 `snake_case` 列在 DTO 中显式映射，不要依赖全局命名策略。
- 所有接口前缀 `/api`，返回 `application/json; charset=UTF-8`。
- 本地开发端口默认 **8086**（前端 `vite.config.ts` 已把 `/api` 代理到这里），可通过配置覆盖。
- 启动时不得自动创建示例数据，不得返回任何硬编码的假业务数据。

## 接口契约

### 通用

- 成功响应**直接返回对象或数组，不包 `{ code, data }` 外壳**。
- 时间字段：ISO 8601 UTC 带 `Z`，如 `2026-11-14T04:07:39.055Z`。
- 删除成功返回 `204` 无响应体；新建返回 `201`。
- 错误体：`{ "code": "...", "message": "..." }`，使用 `@RestControllerAdvice` 统一处理。
- **密码永不出现在任何响应、日志、异常信息中。**
- 前端请求超时 15 秒，所有接口必须在该时间内返回。

### 枚举

```
ConnectionRole:    source | target
ConnectionStatus:  connected | disconnected | error | testing
SslMode:           disable | require | verify-ca | verify-full
LifecycleStatus:   idle | pending | running | success | warning | failed | cancelled
```

### DTO：Connection（响应）

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| id | string | 是 | UUID |
| name | string | 是 | ≤64 |
| role | ConnectionRole | 是 | |
| engine | `postgresql` \| `neon` | 是 | source→postgresql，target→neon |
| host | string | 是 | |
| port | number | 是 | 1~65535 |
| database | string | 是 | |
| username | string | 是 | |
| sslMode | SslMode | 是 | |
| status | ConnectionStatus | 是 | 新建默认 disconnected |
| latencyMs | number | 否 | 未测试时省略 |
| serverVersion | string | 否 | |
| lastCheckedAt | string | 否 | |
| createdAt | string | 是 | |
| description | string | 否 | ≤200 |

### DTO：ConnectionDraft（请求）

`name`、`role`、`host`、`port`、`database`、`username`、`password`、`sslMode` 必填，`description` 可选。

**编辑语义**：`password` 为空字符串表示保留原密码；非空则更新。更新成功后必须把 `status` 置为 `disconnected`，并清空 `latencyMs`、`lastCheckedAt`。

### DTO：ConnectionTestResult

`success: boolean`、`latencyMs: number`、`serverVersion?: string`、`message: string`（中文）、`mocked: boolean`。真实实现中 **`mocked` 必须为 `false`**。

### DTO：QueryExecution

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| connectionId | string | 回传请求值 |
| status | `success` \| `error` | 业务失败也返回 HTTP 200 |
| durationMs | number | 服务端实测，**必须是数值**，不要返回字符串 |
| executedAt | string | ISO 8601 |
| affectedRows | number? | 只读接口不返回；如返回请用 `null` 或省略 |
| result | QueryResult? | 有结果集时返回 |
| errorMessage | string? | status=error 时必填 |
| mocked | boolean | 必须为 false，建议显式返回 |

`QueryResult`：`columns: [{ key, title, dataType }]`、`rows: object[]`（以 `column.key` 为键，值仅 string/number/boolean/null）、`rowCount: number`、`truncated: boolean`。

### 接口清单

#### 1. GET /api/connections

返回 `DatabaseConnection[]`。不分页。

#### 2. POST /api/connections

请求 `ConnectionDraft`，返回 `201` + `DatabaseConnection`，`status` 为 `disconnected`。

要求：`name` 唯一；密码使用 AES-GCM（密钥来自环境变量）或 KMS 加密存储，禁止明文。

#### 3. PUT /api/connections/{id}

请求 `ConnectionDraft`，返回 `200` + `DatabaseConnection`。不存在返回 `404`。

#### 4. DELETE /api/connections/{id}

返回 `204`。若存在运行中的迁移任务引用该连接，返回 `409` + 说明性 `message`。

#### 5. POST /api/connections/{id}/test

无请求体，返回 `ConnectionTestResult`。

要求：真实建立 JDBC 连接并执行 `SELECT version()`；连接超时 5 秒；成功后回写 `status/latencyMs/serverVersion/lastCheckedAt`，失败置 `status=error`。

#### 6. POST /api/connections/test

请求 `ConnectionDraft`，返回 `ConnectionTestResult`。**不落库、不修改已有连接**，用于表单内即时测试。

#### 7. GET /api/dashboard

返回：

```json
{
  "metrics": {
    "totalTasks": 12, "runningTasks": 2, "successRate": 94.6,
    "totalDataGb": 38.2, "weeklyNewTasks": 3,
    "successRateDelta": 1.2, "weeklyDataGb": 6.4
  },
  "recentTasks": [{
    "id": "task-1001", "name": "orders 核心库迁移", "status": "running",
    "phase": "数据同步", "progress": 68,
    "sourceName": "prod-orders-pg", "targetName": "neon-prod",
    "rowsText": "2,418,300 / 3,560,000",
    "updatedAt": "2026-11-14T04:05:00.000Z"
  }],
  "throughput": [
    { "label": "11-08", "rowsPerSecond": 8200, "gigabytes": 3.2 }
  ],
  "statusSlices": [
    { "status": "success", "label": "已完成", "count": 6 }
  ]
}
```

要求：`recentTasks` 取最近 5~8 条；`rowsText` 是**已格式化文本**（千分位，`已完成 / 总量`）；`throughput` 返回 7 个点，`label` 为 `MM-DD`；`statusSlices.label` 为中文。该接口建议加 5~15 秒缓存。

#### 8. GET /api/connections/{id}/catalog

返回：

```json
{
  "connectionId": "conn-src-01",
  "database": "orders",
  "serverVersion": "PostgreSQL 15.6",
  "schemas": [{ "name": "public", "tableCount": 5 }],
  "tables": [{
    "schema": "public", "name": "orders", "estimatedRows": 1286400,
    "sizePretty": "412 MB", "kind": "table", "comment": "订单主表"
  }]
}
```

要求：包含表与视图（视图 `kind=view`）；排除 `pg_catalog`、`information_schema`、`pg_toast`、`pg_temp%`；`estimatedRows` 取 `reltuples` 并归零负数；`sizePretty` 使用 `pg_size_pretty`。

#### 9. GET /api/connections/{id}/tables/{schema}/{table}

返回：

```json
{
  "schema": "public", "name": "orders",
  "estimatedRows": 1286400, "sizePretty": "412 MB",
  "kind": "table", "comment": "订单主表", "owner": "migration_rw",
  "columns": [{
    "name": "id", "dataType": "bigint", "nullable": false,
    "defaultValue": "nextval('orders_id_seq')",
    "isPrimaryKey": true, "comment": "订单 ID"
  }],
  "indexes": [{
    "name": "idx_orders_customer_id", "unique": false,
    "definition": "CREATE INDEX idx_orders_customer_id ON public.orders USING btree (customer_id)"
  }],
  "constraints": [{
    "name": "orders_pkey", "type": "PRIMARY KEY", "definition": "PRIMARY KEY (id)"
  }],
  "ddl": "CREATE TABLE public.orders (...);"
}
```

要求：

- `columns` 按 `attnum` 排序，`dataType` 为 `format_type` 结果（如 `varchar(32)`、`numeric(14,2)`）。
- `constraints.type` 取值必须为 `PRIMARY KEY` / `FOREIGN KEY` / `UNIQUE` / `CHECK`（含空格）。
- `ddl` 必须是可执行的建表语句；视图返回 `CREATE OR REPLACE VIEW`。
- 对象不存在返回 `404`，`message` 形如 `对象 public.xxx 不存在`。
- `schema` / `table` 路径参数必须 URL 解码且**保留大小写**，不得统一转小写。

#### 10. POST /api/sql/execute（只读数据查询）

请求：

```json
{ "connectionId": "conn-src-01", "sql": "SELECT ...", "maxRows": 100 }
```

要求：

1. 通过 JDBC 执行，前端永不直连数据库。
2. 设置 `statement_timeout`（建议 10 秒），必须保证 15 秒内响应。
3. `maxRows` 默认 100，服务端强制上限 1000；超出则截断并置 `truncated=true`。
4. `sql` 可能包含注释、多行、末尾分号。**只执行第一条有效语句**（跳过纯注释）。
5. 列 `key` 必须唯一：重复列名自动追加 `_2`、`_3`，`title` 保留原列名。
6. 值序列化：`timestamp/date → ISO 字符串`；`jsonb → JSON 字符串`；`bytea → Base64`；`bigint/numeric → 字符串`防精度丢失。
7. SQL 语法错误、表不存在等业务失败返回 **HTTP 200** + `status="error"` + 原始 `errorMessage`。
8. **只读强制**：仅允许 `SELECT` / `WITH` / `EXPLAIN` / `SHOW` / `VALUES` / `TABLE`。使用只读账号，或在事务中执行 `SET TRANSACTION READ ONLY`。检测到 `INSERT` / `UPDATE` / `DELETE` / `MERGE` / `TRUNCATE` / DDL 等语句时，**不要下发执行**，直接返回 HTTP 200 + `status="error"` + 中文 `errorMessage`（如「当前连接为只读查询模式，仅支持 SELECT / WITH / EXPLAIN / SHOW」）。
   - 前端虽会拦截非只读语句，但那是交互层提示，**不能作为安全边界**。

### 元数据查询参考 SQL

视为唯一数据源，不要用 JPA 反射或注解推断表结构。

**对象目录**

```sql
SELECT n.nspname AS schema_name,
       c.relname AS object_name,
       c.relkind,
       GREATEST(c.reltuples, 0)::bigint AS estimated_rows,
       pg_size_pretty(pg_total_relation_size(c.oid)) AS size_pretty,
       pg_get_userbyid(c.relowner) AS owner_name,
       obj_description(c.oid, 'pg_class') AS comment
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r','p','v','m')
  AND n.nspname NOT IN ('pg_catalog','information_schema','pg_toast')
  AND n.nspname NOT LIKE 'pg_temp%'
ORDER BY n.nspname, c.relname;
```

**字段**

```sql
SELECT a.attname AS column_name,
       format_type(a.atttypid, a.atttypmod) AS data_type,
       NOT a.attnotnull AS nullable,
       pg_get_expr(d.adbin, d.adrelid) AS default_value,
       col_description(a.attrelid, a.attnum) AS comment,
       EXISTS (
         SELECT 1 FROM pg_constraint con
         WHERE con.conrelid = a.attrelid
           AND con.contype = 'p'
           AND a.attnum = ANY (con.conkey)
       ) AS is_primary_key
FROM pg_attribute a
JOIN pg_class c ON c.oid = a.attrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
WHERE n.nspname = ? AND c.relname = ?
  AND a.attnum > 0 AND NOT a.attisdropped
ORDER BY a.attnum;
```

**索引**

```sql
SELECT ic.relname AS index_name,
       pg_get_indexdef(ix.indexrelid) AS definition,
       ix.indisunique AS is_unique
FROM pg_index ix
JOIN pg_class tc ON tc.oid = ix.indrelid
JOIN pg_namespace n ON n.oid = tc.relnamespace
JOIN pg_class ic ON ic.oid = ix.indexrelid
WHERE n.nspname = ? AND tc.relname = ?
ORDER BY ix.indisprimary DESC, ic.relname;
```

**约束**

```sql
SELECT con.conname AS name,
       CASE con.contype
         WHEN 'p' THEN 'PRIMARY KEY'
         WHEN 'f' THEN 'FOREIGN KEY'
         WHEN 'u' THEN 'UNIQUE'
         WHEN 'c' THEN 'CHECK'
         ELSE con.contype::text
       END AS type,
       pg_get_constraintdef(con.oid) AS definition
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = ? AND c.relname = ?
ORDER BY con.contype;
```

> PostgreSQL 没有内置 `pg_get_tabledef`，DDL 必须由上述字段、默认值、约束、索引、注释自行拼装，并保证可执行。

### 连接池管理

实现 `ConnectionRegistry`：按连接 ID 缓存 `HikariDataSource`，连接信息更新或删除时逐出并关闭旧池；设置 `connectionTimeout=5000`、`validationTimeout=3000`，避免测试接口卡死。**不要为列表接口创建连接池。**

### 交付物

```
src/main/java/<base-package>/
  common/        ApiErrorResponse, GlobalExceptionHandler, PageResponse(备用)
  config/        WebConfig(CORS), CryptoConfig, JacksonConfig
  connection/    ConnectionController, ConnectionService, ConnectionRepository,
                 ConnectionEntity, ConnectionDtos, ConnectionRegistry, PasswordCipher
  catalog/       CatalogController, CatalogService, MetadataQueries, DdlBuilder
  sql/           SqlController, SqlExecutionService, SqlResultMapper
  dashboard/     DashboardController, DashboardService
```

- 建表脚本放 `src/main/resources/db/migration/`，字段含 `password_ciphertext`，**不得有 `password` 明文字段**。
- 配置示例写进 `application.yml`：数据库连接、加密密钥环境变量 `NEONBRIDGE_SECRET_KEY`、CORS 允许域。
- 为 DDL 拼装、列名去重、`maxRows` 截断逻辑补充单元测试。

### 禁止事项

- 禁止返回硬编码假数据；禁止在接口层伪造 `mocked=true`。
- 禁止把前端 Mock 行为（如 host 含 `invalid` 才失败）复制到后端。
- 禁止修改接口路径、字段名、枚举值、响应外壳。
- 禁止在日志中打印密码、完整 JDBC URL 中的凭证。
- 禁止让前端连接数据库或执行任意未经授权的管理命令。

### 验收标准

1. `mvn -q -DskipTests package` 通过，应用可启动。
2. 以下请求返回结构符合本文件：

```bash
curl -s http://localhost:8086/api/connections
curl -s -X POST http://localhost:8086/api/connections/test \
  -H 'Content-Type: application/json' \
  -d '{"name":"t","role":"source","host":"127.0.0.1","port":5432,"database":"postgres","username":"postgres","password":"x","sslMode":"disable"}'
curl -s http://localhost:8086/api/connections/{id}/catalog
curl -s http://localhost:8086/api/connections/{id}/tables/public/orders
curl -s -X POST http://localhost:8086/api/sql/execute \
  -H 'Content-Type: application/json' \
  -d '{"connectionId":"{id}","sql":"SELECT 1 AS ok","maxRows":100}'
curl -s -X POST http://localhost:8086/api/sql/execute \
  -H 'Content-Type: application/json' \
  -d '{"connectionId":"{id}","sql":"UPDATE public.orders SET status = 1","maxRows":100}'
```

3. `SELECT * FROM 不存在的表` 返回 `200` + `status="error"`，`errorMessage` 含 `does not exist`。
4. 上面的 `UPDATE` 请求返回 `200` + `status="error"`，且**数据库实际未被修改**（只读保护生效）。
5. 新建连接响应中不含 `password` 字段；日志中无明文密码。
6. `durationMs` 为 JSON 数值而非字符串。
7. 所有响应时间 < 15 秒。
8. 前端配置 `VITE_USE_MOCK_CONNECTIONS=false` 与 `VITE_USE_MOCK_SQL=false` 后，连接列表、数据库浏览器、数据查询三页可正常使用。

## 执行步骤

1. 先输出文件计划与将要新增的类清单，等我确认。
2. 按 `connection → catalog → sql → dashboard` 顺序实现，每完成一个模块自检编译。
3. 每个模块完成后说明：新增文件、接口路径、依赖的真实数据来源。
4. 全部完成后输出验收清单的逐项结果，并列出未覆盖项。

---

# 附录：给使用者的说明

- 本 Skill 只定义**当前前端已对接的 10 个接口**，避免后端提前实现未定稿功能。
- 前端切换方式（`/api` 已由 Vite proxy 转发到 `http://localhost:8086`）：

```bash
# .env.local
VITE_API_BASE_URL=/api
VITE_USE_MOCK_CONNECTIONS=false
VITE_USE_MOCK_SQL=false
```

```bash
npm run dev
```

- 若后端端口不是 8086，修改 `vite.config.ts` 中的 proxy target，或直接设置 `VITE_API_BASE_URL`。
- 若后端阶段需要迁移任务等接口，另行基于 `docs/backend-api-design.md` 第 9 章扩展。
