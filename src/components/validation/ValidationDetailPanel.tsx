import { Alert, Button, Spin, Table, Tag, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { CircleAlert, GitCompareArrows, RefreshCw, ShieldCheck } from 'lucide-react'
import dayjs from 'dayjs'
import type { ValidationRun, ValidationTableResult } from '@/types/validation'
import { EmptyState } from '@/components/common/EmptyState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatDuration, formatRows } from '@/components/migration/migrationMeta'
import { validationModeLabels } from './validationMeta'

interface ValidationDetailPanelProps {
  run?: ValidationRun
  loading: boolean
  refreshing?: boolean
  error?: Error | null
  onRefresh: () => void
}

const columns: ColumnsType<ValidationTableResult> = [
  {
    title: '对象',
    key: 'table',
    render: (_, record) => (
      <span className="mono truncate text-xs text-ink">
        <span className="text-ink-3">{record.schema}.</span>
        {record.table}
      </span>
    ),
  },
  {
    title: '源行数',
    key: 'sourceRows',
    width: 108,
    render: (_, record) => <span className="mono text-2xs text-ink-2">{formatRows(record.sourceRows)}</span>,
  },
  {
    title: '目标行数',
    key: 'targetRows',
    width: 108,
    render: (_, record) => <span className="mono text-2xs text-ink-2">{formatRows(record.targetRows)}</span>,
  },
  {
    title: '差异行',
    key: 'keyDiff',
    width: 86,
    render: (_, record) =>
      record.status === 'failed' ? '—' : Math.max(Math.abs(record.rowDiff), record.keyDiff) > 0 ? (
        <span className="mono text-2xs text-warning">{formatRows(Math.max(Math.abs(record.rowDiff), record.keyDiff))}</span>
      ) : (
        <span className="mono text-2xs text-ink-3">0</span>
      ),
  },
  {
    title: '校验和',
    key: 'checksum',
    width: 92,
    render: (_, record) =>
      record.status === 'pending' ? (
        <span className="text-2xs text-ink-3">待校验</span>
      ) : record.checksumMatched == null ? (
        <span className="text-2xs text-ink-3">未计算</span>
      ) : record.checksumMatched ? (
        <Tag bordered={false} color="green" className="!m-0 !text-2xs">一致</Tag>
      ) : (
        <Tag bordered={false} color="orange" className="!m-0 !text-2xs">不一致</Tag>
      ),
  },
  {
    title: '状态',
    key: 'status',
    width: 92,
    render: (_, record) => (
      <Tooltip title={record.errorMessage}>
        <span><StatusBadge status={record.status} /></span>
      </Tooltip>
    ),
  },
]

export function ValidationDetailPanel({
  run,
  loading,
  refreshing,
  error,
  onRefresh,
}: ValidationDetailPanelProps) {
  if (loading && !run) {
    return (
      <section className="panel flex min-h-[480px] items-center justify-center">
        <Spin tip="正在加载校验结果">
          <div className="h-24 w-56" />
        </Spin>
      </section>
    )
  }

  if (error) {
    return (
      <section className="panel flex min-h-[420px] items-center justify-center">
        <EmptyState
          icon={CircleAlert}
          title="校验结果加载失败"
          description={error.message}
          action={<Button size="small" onClick={onRefresh}>重试</Button>}
        />
      </section>
    )
  }

  if (!run) {
    return (
      <section className="panel flex min-h-[420px] items-center justify-center">
        <EmptyState
          icon={GitCompareArrows}
          title="选择左侧校验记录"
          description="查看对象级行数、主键与内容差异"
        />
      </section>
    )
  }

  const tablesWithSamples = run.tables.filter((table) => table.samples.length > 0)

  return (
    <section className="panel flex min-h-[480px] min-w-0 flex-col overflow-hidden">
      <div className="flex min-h-[64px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold text-ink">{run.taskName}</h2>
            <StatusBadge status={run.status} />
            <span className="rounded border border-line bg-surface-2 px-1.5 py-px font-mono text-2xs text-ink-3">
              {run.id}
            </span>
            <span className="text-2xs text-ink-3">{validationModeLabels[run.mode]}</span>
          </div>
          <div className="mt-1 flex truncate items-center gap-1 font-mono text-2xs text-ink-3">
            <span>{run.sourceName}</span>
            <GitCompareArrows size={10} className="shrink-0" />
            <span>{run.targetName}</span>
            <span>·</span>
            <span>{dayjs(run.createdAt).format('MM-DD HH:mm:ss')}</span>
          </div>
        </div>
        <Tooltip title="刷新校验结果">
          <Button
            type="text"
            size="small"
            aria-label="刷新校验结果"
            icon={<RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />}
            onClick={onRefresh}
          />
        </Tooltip>
      </div>

      {run.status === 'running' && (
        <div className="shrink-0 border-b border-line px-4 py-3">
          <div className="flex items-center justify-between text-2xs text-ink-3">
            <span>正在比对源端与目标端数据…</span>
            <span className="font-mono">{run.progress}%</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-hover">
            <div
              className="h-full rounded-full bg-running transition-[width] duration-500"
              style={{ width: `${run.progress}%` }}
            />
          </div>
        </div>
      )}

      {run.status === 'failed' && (
        <Alert
          className="mx-4 mt-3"
          type="error"
          showIcon
          message="校验执行失败"
          description={run.errorMessage ?? '未知错误'}
        />
      )}

      <div className="grid shrink-0 grid-cols-2 border-b border-line bg-surface-2/40 sm:grid-cols-4">
        {[
          ['校验对象', `${run.summary.tables}`],
          ['一致对象', `${run.summary.matchedTables}`],
          ['差异行数', formatRows(run.summary.diffRows)],
          ['执行耗时', formatDuration(run.durationMs ? run.durationMs / 1000 : undefined)],
        ].map(([label, value]) => (
          <div key={label} className="border-r border-line px-4 py-2.5 last:border-r-0">
            <div className="text-2xs text-ink-3">{label}</div>
            <div className="mono mt-1 truncate text-ink" title={value}>{value}</div>
          </div>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="border-b border-line px-4 py-3">
          <div className="mb-2 flex items-center gap-2">
            <ShieldCheck size={13} className="text-accent" />
            <span className="text-xs font-medium text-ink">对象校验结果</span>
          </div>
          <Table<ValidationTableResult>
            rowKey={(record) => `${record.schema}.${record.table}`}
            size="small"
            columns={columns}
            dataSource={run.tables}
            pagination={false}
            scroll={{ x: 720 }}
          />
        </div>

        <div className="px-4 py-3">
          <div className="mb-2 flex items-center gap-2">
            <GitCompareArrows size={13} className="text-warning" />
            <span className="text-xs font-medium text-ink">差异抽样</span>
            <span className="text-2xs text-ink-3">
              {tablesWithSamples.length > 0 ? `${tablesWithSamples.length} 个对象存在差异` : '暂无差异'}
            </span>
          </div>
          {tablesWithSamples.length === 0 ? (
            <p className="text-2xs leading-5 text-ink-3">
              本次没有可展示的差异样本，请查看表级状态。
            </p>
          ) : (
            <div className="space-y-2">
              {tablesWithSamples.map((table) => (
                <div key={`${table.schema}.${table.table}`} className="rounded-md border border-line">
                  <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-2/60 px-2.5 py-1.5">
                    <span className="mono truncate text-2xs text-ink-2">
                      {table.schema}.{table.table}
                    </span>
                    <span className="font-mono text-2xs text-warning">
                      {formatRows(table.keyDiff)} 行差异
                    </span>
                  </div>
                  <div className="divide-y divide-line">
                    {table.samples.map((sample) => (
                      <div
                        key={`${sample.key}-${sample.column}`}
                        className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 px-2.5 py-1.5 text-2xs"
                      >
                        <span className="mono truncate text-ink-2" title={sample.key}>{sample.key}</span>
                        <span className="mono truncate text-ink-3">{sample.column}</span>
                        <span className="mono truncate text-ink-3" title={sample.sourceValue ?? 'NULL'}>
                          {sample.sourceValue ?? 'NULL'}
                        </span>
                        <span className="mono truncate text-warning" title={sample.targetValue ?? 'NULL'}>
                          {sample.targetValue ?? 'NULL'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <p className="text-2xs text-ink-3">
                左列为源端值，右列为目标端值。差异行未自动修复，请在确认后重新迁移对应批次。
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
