import { useState } from 'react'
import { App as AntdApp, Button, Spin, Table, Tabs, Tag, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  CircleAlert,
  Code2,
  Copy,
  ExternalLink,
  KeyRound,
  RefreshCw,
  Table2,
  View,
} from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import type { ColumnInfo, ConstraintInfo, IndexInfo, TableDetail } from '@/types/database'

interface TableDetailPanelProps {
  detail?: TableDetail
  loading: boolean
  refreshing: boolean
  error?: Error | null
  onRefresh: () => void
  onOpenSql: (detail: TableDetail) => void
}

type DetailTab = 'columns' | 'indexes' | 'constraints' | 'ddl'

const numberFormatter = new Intl.NumberFormat('zh-CN')

const columnColumns: ColumnsType<ColumnInfo> = [
  {
    title: '字段',
    key: 'name',
    width: 230,
    render: (_, column) => (
      <div className="flex items-start gap-2 py-0.5">
        {column.isPrimaryKey && <KeyRound size={13} className="mt-0.5 shrink-0 text-warning" />}
        <div className="min-w-0">
          <div className="mono font-medium text-ink">{column.name}</div>
          {column.comment && <div className="mt-0.5 text-2xs text-ink-3">{column.comment}</div>}
        </div>
      </div>
    ),
  },
  {
    title: '数据类型',
    dataIndex: 'dataType',
    key: 'dataType',
    width: 160,
    render: (value: string) => <span className="mono text-accent">{value}</span>,
  },
  {
    title: '可空',
    dataIndex: 'nullable',
    key: 'nullable',
    width: 90,
    render: (nullable: boolean) => (
      <span className={`font-mono text-2xs ${nullable ? 'text-ink-3' : 'text-warning'}`}>
        {nullable ? 'NULL' : 'NOT NULL'}
      </span>
    ),
  },
  {
    title: '默认值',
    dataIndex: 'defaultValue',
    key: 'defaultValue',
    width: 250,
    render: (value?: string) => value
      ? <span className="mono break-all text-ink-2">{value}</span>
      : <span className="text-ink-3">—</span>,
  },
]

const indexColumns: ColumnsType<IndexInfo> = [
  { title: '索引名称', dataIndex: 'name', key: 'name', width: 240, render: (value: string) => <span className="mono text-ink">{value}</span> },
  {
    title: '属性',
    dataIndex: 'unique',
    key: 'unique',
    width: 100,
    render: (unique: boolean) => unique ? <Tag color="teal">UNIQUE</Tag> : <span className="text-2xs text-ink-3">INDEX</span>,
  },
  { title: '定义', dataIndex: 'definition', key: 'definition', render: (value: string) => <span className="mono break-all leading-5 text-ink-2">{value}</span> },
]

const constraintColumns: ColumnsType<ConstraintInfo> = [
  { title: '约束名称', dataIndex: 'name', key: 'name', width: 250, render: (value: string) => <span className="mono text-ink">{value}</span> },
  {
    title: '类型',
    dataIndex: 'type',
    key: 'type',
    width: 130,
    render: (value: ConstraintInfo['type']) => (
      <span className={`font-mono text-2xs ${value === 'PRIMARY KEY' ? 'text-warning' : 'text-accent'}`}>{value}</span>
    ),
  },
  { title: '定义', dataIndex: 'definition', key: 'definition', render: (value: string) => <span className="mono break-all leading-5 text-ink-2">{value}</span> },
]

export function TableDetailPanel({
  detail,
  loading,
  refreshing,
  error,
  onRefresh,
  onOpenSql,
}: TableDetailPanelProps) {
  const { message } = AntdApp.useApp()
  const [activeTab, setActiveTab] = useState<DetailTab>('columns')

  const copyDdl = async () => {
    if (!detail) return
    try {
      await navigator.clipboard.writeText(detail.ddl)
      message.success('Mock DDL 已复制到剪贴板')
    } catch {
      message.error('复制失败，请在 DDL 页签中手动复制')
    }
  }

  let content
  if (detail) {
    if (activeTab === 'columns') {
      content = (
        <Table<ColumnInfo>
          rowKey="name"
          size="small"
          columns={columnColumns}
          dataSource={detail.columns}
          pagination={false}
          scroll={{ x: 760 }}
        />
      )
    } else if (activeTab === 'indexes') {
      content = detail.indexes.length ? (
        <Table<IndexInfo>
          rowKey="name"
          size="small"
          columns={indexColumns}
          dataSource={detail.indexes}
          pagination={false}
          scroll={{ x: 700 }}
        />
      ) : (
        <EmptyState icon={Code2} title="没有索引" description="该对象未返回索引定义" />
      )
    } else if (activeTab === 'constraints') {
      content = detail.constraints.length ? (
        <Table<ConstraintInfo>
          rowKey="name"
          size="small"
          columns={constraintColumns}
          dataSource={detail.constraints}
          pagination={false}
          scroll={{ x: 700 }}
        />
      ) : (
        <EmptyState icon={KeyRound} title="没有约束" description="该对象未返回约束定义" />
      )
    } else {
      content = (
        <pre className="mono m-4 overflow-auto rounded-md border border-line bg-surface-2 p-4 leading-5 text-ink-2">
          {detail.ddl}
        </pre>
      )
    }
  }

  return (
    <section className="panel flex min-h-[520px] min-w-0 flex-col overflow-hidden lg:min-h-0">
      {!detail && !loading && !error ? (
        <EmptyState icon={Table2} title="选择一个数据库对象" description="从左侧对象树选择表或视图以查看结构" />
      ) : loading ? (
        <div className="flex flex-1 items-center justify-center"><Spin /></div>
      ) : error ? (
        <EmptyState
          icon={CircleAlert}
          title="对象详情加载失败"
          description={error.message}
          action={<Button size="small" onClick={onRefresh}>重试</Button>}
        />
      ) : detail ? (
        <>
          <div className="flex min-h-[68px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-accent/25 bg-accent-soft text-accent">
                {detail.kind === 'view' ? <View size={17} /> : <Table2 size={17} />}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="mono truncate text-base font-semibold text-ink">{detail.schema}.{detail.name}</h2>
                  <span className="rounded border border-line bg-surface-2 px-1.5 py-px text-2xs uppercase text-ink-3">{detail.kind}</span>
                </div>
                <p className="mt-1 truncate text-xs text-ink-3">{detail.comment || '暂无对象注释'}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Tooltip title="刷新对象详情">
                <Button type="text" size="small" aria-label="刷新对象详情" icon={<RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />} onClick={onRefresh} />
              </Tooltip>
              <Button size="small" icon={<Copy size={13} />} onClick={copyDdl}>复制 DDL</Button>
              <Button size="small" type="primary" icon={<ExternalLink size={13} />} onClick={() => onOpenSql(detail)}>在 SQL 中打开</Button>
            </div>
          </div>

          <div className="grid shrink-0 grid-cols-2 border-b border-line bg-surface-2/40 sm:grid-cols-4">
            {[
              ['估算行数', numberFormatter.format(detail.estimatedRows)],
              ['对象大小', detail.sizePretty],
              ['字段数量', String(detail.columns.length)],
              ['所有者', detail.owner],
            ].map(([label, value]) => (
              <div key={label} className="border-r border-line px-4 py-2.5 last:border-r-0">
                <div className="text-2xs text-ink-3">{label}</div>
                <div className="mono mt-1 truncate text-ink" title={value}>{value}</div>
              </div>
            ))}
          </div>

          <Tabs
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key as DetailTab)}
            size="small"
            className="shrink-0 [&_.ant-tabs-nav]:mb-0 [&_.ant-tabs-nav]:px-4 [&_.ant-tabs-content-holder]:hidden"
            items={[
              { key: 'columns', label: `字段 ${detail.columns.length}` },
              { key: 'indexes', label: `索引 ${detail.indexes.length}` },
              { key: 'constraints', label: `约束 ${detail.constraints.length}` },
              { key: 'ddl', label: 'DDL' },
            ]}
          />
          <div className="min-h-0 flex-1 overflow-auto">{content}</div>
        </>
      ) : null}
    </section>
  )
}
