import type {
  ColumnInfo,
  DatabaseCatalog,
  IndexInfo,
  ConstraintInfo,
  TableDetail,
  TableSummary,
} from '@/types/database'
import { mockDelay } from './utils'

const col = (
  name: string,
  dataType: string,
  options: Partial<ColumnInfo> = {},
): ColumnInfo => ({
  name,
  dataType,
  nullable: options.nullable ?? true,
  defaultValue: options.defaultValue,
  isPrimaryKey: options.isPrimaryKey ?? false,
  comment: options.comment,
})

const pk = (table: string, column = 'id'): ConstraintInfo => ({
  name: `${table}_pkey`,
  type: 'PRIMARY KEY',
  definition: `PRIMARY KEY (${column})`,
})

export interface TableSeed extends TableSummary {
  columns: ColumnInfo[]
  indexes?: IndexInfo[]
  constraints?: ConstraintInfo[]
  owner?: string
}

const seeds: TableSeed[] = [
  {
    schema: 'public',
    name: 'orders',
    estimatedRows: 1_286_400,
    sizePretty: '412 MB',
    kind: 'table',
    comment: '订单主表',
    columns: [
      col('id', 'bigint', { nullable: false, isPrimaryKey: true, defaultValue: "nextval('orders_id_seq')", comment: '订单 ID' }),
      col('order_no', 'varchar(32)', { nullable: false, comment: '业务订单号' }),
      col('customer_id', 'bigint', { nullable: false, comment: '客户 ID' }),
      col('status', 'varchar(16)', { nullable: false, defaultValue: "'pending'", comment: '订单状态' }),
      col('total_amount', 'numeric(14,2)', { nullable: false, comment: '订单总额' }),
      col('currency', 'char(3)', { nullable: false, defaultValue: "'CNY'" }),
      col('paid_at', 'timestamptz', { comment: '支付时间' }),
      col('created_at', 'timestamptz', { nullable: false, defaultValue: 'now()' }),
      col('updated_at', 'timestamptz', { nullable: false, defaultValue: 'now()' }),
    ],
    indexes: [
      { name: 'orders_pkey', unique: true, definition: 'CREATE UNIQUE INDEX orders_pkey ON public.orders USING btree (id)' },
      { name: 'idx_orders_customer_id', unique: false, definition: 'CREATE INDEX idx_orders_customer_id ON public.orders USING btree (customer_id)' },
      { name: 'idx_orders_status_created_at', unique: false, definition: 'CREATE INDEX idx_orders_status_created_at ON public.orders USING btree (status, created_at DESC)' },
    ],
    constraints: [
      pk('orders'),
      { name: 'orders_customer_id_fkey', type: 'FOREIGN KEY', definition: 'FOREIGN KEY (customer_id) REFERENCES public.customers(id)' },
      { name: 'orders_status_check', type: 'CHECK', definition: "CHECK (status IN ('pending','paid','shipped','closed','refunded'))" },
      { name: 'orders_order_no_key', type: 'UNIQUE', definition: 'UNIQUE (order_no)' },
    ],
  },
  {
    schema: 'public',
    name: 'order_items',
    estimatedRows: 3_542_800,
    sizePretty: '688 MB',
    kind: 'table',
    comment: '订单明细',
    columns: [
      col('id', 'bigint', { nullable: false, isPrimaryKey: true, defaultValue: "nextval('order_items_id_seq')" }),
      col('order_id', 'bigint', { nullable: false }),
      col('product_id', 'bigint', { nullable: false }),
      col('quantity', 'integer', { nullable: false, defaultValue: '1' }),
      col('unit_price', 'numeric(12,2)', { nullable: false }),
      col('discount', 'numeric(5,2)', { defaultValue: '0' }),
      col('created_at', 'timestamptz', { nullable: false, defaultValue: 'now()' }),
    ],
    indexes: [
      { name: 'order_items_pkey', unique: true, definition: 'CREATE UNIQUE INDEX order_items_pkey ON public.order_items USING btree (id)' },
      { name: 'idx_order_items_order_id', unique: false, definition: 'CREATE INDEX idx_order_items_order_id ON public.order_items USING btree (order_id)' },
    ],
    constraints: [
      pk('order_items'),
      { name: 'order_items_order_id_fkey', type: 'FOREIGN KEY', definition: 'FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE' },
      { name: 'order_items_product_id_fkey', type: 'FOREIGN KEY', definition: 'FOREIGN KEY (product_id) REFERENCES public.products(id)' },
    ],
  },
  {
    schema: 'public',
    name: 'customers',
    estimatedRows: 186_200,
    sizePretty: '64 MB',
    kind: 'table',
    comment: '客户信息',
    columns: [
      col('id', 'bigint', { nullable: false, isPrimaryKey: true, defaultValue: "nextval('customers_id_seq')" }),
      col('email', 'varchar(255)', { nullable: false }),
      col('full_name', 'varchar(128)', { nullable: false }),
      col('phone', 'varchar(32)'),
      col('tier', 'varchar(16)', { nullable: false, defaultValue: "'standard'" }),
      col('is_active', 'boolean', { nullable: false, defaultValue: 'true' }),
      col('created_at', 'timestamptz', { nullable: false, defaultValue: 'now()' }),
    ],
    indexes: [
      { name: 'customers_pkey', unique: true, definition: 'CREATE UNIQUE INDEX customers_pkey ON public.customers USING btree (id)' },
      { name: 'idx_customers_email', unique: true, definition: 'CREATE UNIQUE INDEX idx_customers_email ON public.customers USING btree (email)' },
    ],
    constraints: [pk('customers'), { name: 'customers_email_key', type: 'UNIQUE', definition: 'UNIQUE (email)' }],
  },
  {
    schema: 'public',
    name: 'products',
    estimatedRows: 24_680,
    sizePretty: '12 MB',
    kind: 'table',
    comment: '商品目录',
    columns: [
      col('id', 'bigint', { nullable: false, isPrimaryKey: true, defaultValue: "nextval('products_id_seq')" }),
      col('sku', 'varchar(64)', { nullable: false }),
      col('title', 'varchar(255)', { nullable: false }),
      col('category', 'varchar(64)'),
      col('price', 'numeric(12,2)', { nullable: false }),
      col('stock', 'integer', { nullable: false, defaultValue: '0' }),
      col('is_active', 'boolean', { nullable: false, defaultValue: 'true' }),
    ],
    indexes: [{ name: 'products_pkey', unique: true, definition: 'CREATE UNIQUE INDEX products_pkey ON public.products USING btree (id)' }],
    constraints: [pk('products'), { name: 'products_sku_key', type: 'UNIQUE', definition: 'UNIQUE (sku)' }],
  },
  {
    schema: 'public',
    name: 'inventory_snapshot',
    estimatedRows: 96_400,
    sizePretty: '28 MB',
    kind: 'table',
    comment: '库存快照（每日）',
    columns: [
      col('id', 'bigint', { nullable: false, isPrimaryKey: true, defaultValue: "nextval('inventory_snapshot_id_seq')" }),
      col('product_id', 'bigint', { nullable: false }),
      col('warehouse', 'varchar(32)', { nullable: false }),
      col('quantity', 'integer', { nullable: false }),
      col('snapshot_date', 'date', { nullable: false }),
    ],
    indexes: [{ name: 'inventory_snapshot_pkey', unique: true, definition: 'CREATE UNIQUE INDEX inventory_snapshot_pkey ON public.inventory_snapshot USING btree (id)' }],
    constraints: [pk('inventory_snapshot')],
  },
  {
    schema: 'analytics',
    name: 'events',
    estimatedRows: 8_420_000,
    sizePretty: '2.4 GB',
    kind: 'table',
    comment: '行为事件流',
    columns: [
      col('id', 'bigint', { nullable: false, isPrimaryKey: true, defaultValue: "nextval('events_id_seq')" }),
      col('event_name', 'varchar(64)', { nullable: false }),
      col('customer_id', 'bigint'),
      col('properties', 'jsonb', { defaultValue: "'{}'::jsonb" }),
      col('occurred_at', 'timestamptz', { nullable: false }),
    ],
    indexes: [
      { name: 'events_pkey', unique: true, definition: 'CREATE UNIQUE INDEX events_pkey ON analytics.events USING btree (id)' },
      { name: 'idx_events_occurred_at', unique: false, definition: 'CREATE INDEX idx_events_occurred_at ON analytics.events USING btree (occurred_at DESC)' },
    ],
    constraints: [pk('events')],
  },
  {
    schema: 'analytics',
    name: 'daily_metrics',
    estimatedRows: 4_380,
    sizePretty: '2 MB',
    kind: 'view',
    comment: '每日聚合指标视图',
    columns: [
      col('metric_date', 'date', { nullable: false }),
      col('order_count', 'bigint'),
      col('gross_amount', 'numeric'),
      col('active_customers', 'bigint'),
    ],
  },
]

function buildDdl(table: TableSeed) {
  if (table.kind === 'view') {
    return `-- Mock DDL：视图定义来自 information_schema\nCREATE OR REPLACE VIEW ${table.schema}.${table.name} AS\nSELECT\n    date_trunc('day', created_at)::date AS metric_date,\n    count(*) AS order_count,\n    sum(total_amount) AS gross_amount,\n    count(DISTINCT customer_id) AS active_customers\nFROM public.orders\nGROUP BY 1\nORDER BY 1 DESC;`
  }
  const lines = table.columns.map((column) => {
    const parts = [`    ${column.name} ${column.dataType}`]
    if (column.defaultValue) parts.push(`DEFAULT ${column.defaultValue}`)
    if (!column.nullable) parts.push('NOT NULL')
    return parts.join(' ')
  })
  const constraints = (table.constraints ?? []).map((item) => `    CONSTRAINT ${item.name} ${item.definition}`)
  const indexes = (table.indexes ?? [])
    .filter((index) => !index.name.endsWith('_pkey'))
    .map((index) => `${index.definition};`)
    .join('\n')
  return [
    `-- Mock DDL：由 pg_catalog 元数据生成`,
    `CREATE TABLE ${table.schema}.${table.name} (`,
    [...lines, ...constraints].join(',\n'),
    ');',
    '',
    table.comment ? `COMMENT ON TABLE ${table.schema}.${table.name} IS '${table.comment}';` : '',
    indexes,
  ]
    .filter(Boolean)
    .join('\n')
}

const catalogs: Record<string, { database: string; serverVersion: string; tables: TableSeed[] }> = {
  'conn-src-01': {
    database: 'orders',
    serverVersion: 'PostgreSQL 15.6 (Mock)',
    tables: seeds,
  },
  'conn-tgt-01': {
    database: 'neondb',
    serverVersion: 'PostgreSQL 16.4 Neon (Mock)',
    tables: seeds.filter((table) => ['orders', 'customers', 'products'].includes(table.name)),
  },
}

export async function mockGetCatalog(connectionId: string): Promise<DatabaseCatalog> {
  await mockDelay()
  const catalog = catalogs[connectionId]
  if (!catalog) {
    return { connectionId, database: '—', serverVersion: '未检测', schemas: [], tables: [] }
  }
  const schemas = Array.from(new Set(catalog.tables.map((table) => table.schema))).map((name) => ({
    name,
    tableCount: catalog.tables.filter((table) => table.schema === name).length,
  }))
  return {
    connectionId,
    database: catalog.database,
    serverVersion: catalog.serverVersion,
    schemas,
    tables: catalog.tables.map((table) => ({
      schema: table.schema,
      name: table.name,
      estimatedRows: table.estimatedRows,
      sizePretty: table.sizePretty,
      kind: table.kind,
      comment: table.comment,
    })),
  }
}

export async function mockGetTableDetail(
  connectionId: string,
  schema: string,
  table: string,
): Promise<TableDetail> {
  await mockDelay()
  const seed = catalogs[connectionId]?.tables.find(
    (item) => item.schema === schema && item.name === table,
  )
  if (!seed) throw new Error(`对象 ${schema}.${table} 不存在或连接未配置 Mock 元数据`)
  const { columns, indexes = [], constraints = [], owner = 'migration_rw' } = seed
  return {
    schema: seed.schema,
    name: seed.name,
    estimatedRows: seed.estimatedRows,
    sizePretty: seed.sizePretty,
    kind: seed.kind,
    comment: seed.comment,
    owner,
    columns,
    indexes,
    constraints,
    ddl: buildDdl(seed),
  }
}

export function findMockTable(connectionId: string, schema?: string, table?: string) {
  return catalogs[connectionId]?.tables.find(
    (item) => item.name === table && (!schema || item.schema === schema),
  )
}

export function listMockSeeds() {
  return seeds
}
