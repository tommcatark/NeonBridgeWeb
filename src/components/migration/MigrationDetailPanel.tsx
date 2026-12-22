import { Alert, App as AntdApp, Button, Spin, Steps, Tag, Tooltip } from 'antd'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  CircleAlert,
  Copy,
  Clock3,
  Gauge,
  RefreshCw,
  Timer,
  TriangleAlert,
} from 'lucide-react'
import dayjs from 'dayjs'
import type { MigrationAction, MigrationTaskDetail } from '@/types/migration'
import { EmptyState } from '@/components/common/EmptyState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ThroughputChart } from '@/components/charts/ThroughputChart'
import {
  actionMeta,
  availableActions,
  formatDuration,
  formatRows,
  modeLabels,
  phaseLabels,
  cleaningLabels,
  resultLabel,
  retryCleaning,
  progressBarClass,
  remainingSeconds,
  taskDurationSeconds,
} from './migrationMeta'

interface MigrationDetailPanelProps {
  detail?: MigrationTaskDetail
  loading: boolean
  refreshing?: boolean
  error?: Error | null
  actionPending?: MigrationAction
  onAction?: (action: MigrationAction) => void
  onRefresh: () => void
  onEdit?: () => void
  onCopy?: () => void
}

const eventLevelClass: Record<string, string> = {
  info: 'bg-accent',
  warn: 'bg-warning',
  error: 'bg-danger',
}

export function MigrationDetailPanel({
  detail,
  loading,
  refreshing,
  error,
  actionPending,
  onAction,
  onRefresh,
  onEdit,
  onCopy,
}: MigrationDetailPanelProps) {
  const { message } = AntdApp.useApp()
  if (loading && !detail) {
    return (
      <section className="panel flex min-h-[520px] items-center justify-center">
        <Spin tip="正在加载任务详情">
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
          title="任务详情加载失败"
          description={error.message}
          action={<Button size="small" onClick={onRefresh}>重试</Button>}
        />
      </section>
    )
  }

  if (!detail) {
    return (
      <section className="panel flex min-h-[420px] items-center justify-center">
        <EmptyState
          icon={Activity}
          title="选择左侧任务查看实时进度"
          description="监控页每 2 秒拉取一次运行中任务的进度"
        />
      </section>
    )
  }

  const { task, series, events } = detail
  const editBlocked = task.queued || task.status === 'running' || task.status === 'paused'
  const legacy = task.tables.length !== 1 || task.tables.some(t => t.customWrite)
  const editUnavailable = legacy || task.version === undefined ||
    task.tables.filter(table => table.customSql).length !== (detail.queries?.length ?? 0) ||
    task.tables.filter(table => table.customWrite).length !== (detail.writes?.length ?? 0)
  const failedTables = task.tables.filter(table => table.status === 'failed')
    .map(table => `${table.schema}.${table.table}`).join('、')
  const failure = task.errorMessage?.trim() || '此任务未记录具体错误，可查看该任务的错误日志。'
  const errorLogs = new URLSearchParams({ taskId: task.id, level: 'error' })
  const copyFailure = async () => {
    const report = [
      `任务：${task.name}（${task.id}）`,
      `源库：${task.sourceName} → 目标库：${task.targetName}`,
      task.finishedAt && `结束时间：${dayjs(task.finishedAt).format('YYYY-MM-DD HH:mm:ss')}`,
      failedTables && `失败表：${failedTables}`,
      failure,
    ].filter(Boolean).join('\n')
    try {
      await navigator.clipboard.writeText(report)
      message.success('故障信息已复制')
    } catch {
      message.error('复制失败，可手动选择错误文本')
    }
  }
  const actions = onAction && task.phase !== 'cleaning'
    ? availableActions(task.status).filter(action =>
        (!task.queued || action !== 'start') && action !== task.requestedAction &&
        task.requestedAction !== 'cancel' && task.cleaningStatus !== 'unknown')
    : []
  const duration = taskDurationSeconds(task)
  const remaining = remainingSeconds(task)
  const dataDone = task.tables.length > 0 && task.tables.every(t => t.status === 'success')
  const phase = task.cleaningStatus
  const dataStatus = dataDone ? 'finish' : task.status === 'failed' ? 'error'
    : task.status === 'running' ? 'process' : 'wait'
  const cleanStatus = phase === 'success' ? 'finish' : phase === 'running' ? 'process'
    : phase === 'failed' || phase === 'unknown' ? 'error' : 'wait'

  return (
    <section className="panel flex min-h-[520px] min-w-0 flex-col overflow-hidden">
      <div className="flex min-h-[64px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold text-ink">{task.name}</h2>
            <StatusBadge status={task.status} label={resultLabel(task)} />
            <span className="rounded border border-line bg-surface-2 px-1.5 py-px font-mono text-2xs text-ink-3">
              {task.id}
            </span>
            {task.retryCount > 0 && (
              <Link to={'/logs?' + errorLogs.toString()} className="text-xs">
                已重试 {task.retryCount} 次 · 查看历史错误
              </Link>
            )}
          </div>
          <div className="mt-1 flex items-center gap-1 truncate font-mono text-2xs text-ink-3">
            <span className="truncate">{task.sourceName}</span>
            <ArrowRight size={10} className="shrink-0" />
            <span className="truncate">{task.targetName}</span>
            <span>·</span>
            <span>{task.tableCount} 个对象</span>
            <span>·</span>
            <span>{modeLabels[task.mode]}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {task.status === 'success' && !detail.cleaning &&
            <Link to={'/cleaning?connectionId=' + encodeURIComponent(task.targetConnectionId)}>清洗目标库</Link>}
          {onCopy && !editUnavailable && <Button size="small" onClick={onCopy}>复制任务</Button>}
          {onEdit && (
            <Tooltip title={editBlocked ? '请先取消运行，再编辑任务' : legacy ? '旧多表或自定义写入任务请另建单表任务' : editUnavailable ? '请刷新以获取完整任务配置和版本' : undefined}>
              <span><Button size="small" disabled={editBlocked || editUnavailable || Boolean(actionPending)} onClick={onEdit}>编辑任务</Button></span>
            </Tooltip>
          )}
          <Tooltip title="刷新进度">
            <Button
              type="text"
              size="small"
              aria-label="刷新任务详情"
              icon={<RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />}
              onClick={onRefresh}
            />
          </Tooltip>
          {actions.map((action) => {
            const config = actionMeta[action]
            const Icon = config.icon
            return (
              <Button
                key={action}
                size="small"
                danger={action === 'cancel'}
                type={action === 'start' || action === 'resume' || (action === 'rerun' && phase !== 'failed')
                  || (action === 'retry' && phase === 'failed') ? 'primary' : 'default'}
                icon={<Icon size={12} />}
                loading={actionPending === action}
                disabled={Boolean(actionPending) && actionPending !== action}
                onClick={() => onAction?.(action)}
              >
                {action === 'retry' && retryCleaning(task) ? '仅重试清洗' : config.label}
              </Button>
            )
          })}
        </div>
      </div>

      {task.status === 'failed' && (
        <Alert
          className="mx-4 mt-3"
          type="error"
          showIcon
          message={phase === 'failed' ? '迁移已完成，清洗失败' : phase === 'unknown' ? '清洗结果待核对' : '迁移执行失败'}
          description={
            <div className="space-y-2">
              {failedTables && <p className="break-all text-xs">失败表：{failedTables}</p>}
              <pre className="mono m-0 max-h-72 select-text overflow-auto whitespace-pre-wrap break-words text-xs leading-5">
                {failure}
              </pre>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="small" icon={<Copy size={12} />} onClick={copyFailure}>复制故障信息</Button>
                <Link to={'/logs?' + errorLogs.toString()}>查看此任务的错误日志</Link>
              </div>
            </div>
          }
        />
      )}
      {(task.queued || task.requestedAction) && (
        <Alert
          className="mx-4 mt-3"
          type="info"
          showIcon
          message={
            task.requestedAction === 'pause' ? '暂停请求已提交，正在等待当前表完成'
              : task.requestedAction === 'cancel' ? '取消请求已提交，正在停止复制'
                : '已进入执行队列'
          }
        />
      )}
      {task.status === 'warning' && (
        <Alert
          className="mx-4 mt-3"
          type="warning"
          showIcon
          icon={<TriangleAlert size={14} />}
          message="迁移存在警告"
          description={task.errorMessage ?? `已提交 ${formatRows(task.copiedRows)} 行。`}
        />
      )}
      {task.status === 'paused' && (
        <Alert
          className="mx-4 mt-3"
          type="info"
          showIcon
          message="任务已暂停"
          description="已写入的数据保留在目标端，点击「恢复」从中断位置继续。"
        />
      )}
      {task.status === 'cancelled' && (
        <Alert
          className="mx-4 mt-3"
          type="warning"
          showIcon
          message="任务已取消"
          description={`取消前已写入 ${formatRows(task.copiedRows)} 行，数据未回滚。`}
        />
      )}

      <div className="shrink-0 border-b border-line px-4 py-3">
        <Steps size="small" current={dataDone ? 1 : 0} items={[
          { title: '数据迁移', status: dataStatus },
          ...(detail.cleaning ? [{ title: '数据清洗', status: cleanStatus as 'finish' | 'process' | 'error' | 'wait' }] : []),
        ]} />
        {detail.cleaning && <details className="mt-2 text-xs">
          <summary className="cursor-pointer text-ink-2">
            {task.cleaningName ?? '自动清洗'} · {phase ? cleaningLabels[phase] : '迁移成功后执行'}
            {task.cleaningCounts && ' · 各语句影响行数 ' + task.cleaningCounts}
          </summary>
          <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-all">{detail.cleaning.sql}</pre>
        </details>}
      </div>

      <div className="grid shrink-0 grid-cols-2 border-b border-line bg-surface-2/40 sm:grid-cols-5">
        {[
          {
            label: '总体进度',
            value: `${task.progress}%`,
            hint: phase && phase !== 'pending' ? cleaningLabels[phase] : phaseLabels[task.phase],
            icon: Gauge,
          },
          {
            label: '已复制行数',
            value: formatRows(task.copiedRows),
            hint: `共 ${formatRows(task.totalRows)} 行`,
            icon: Activity,
          },
          {
            label: '当前速率',
            value: task.rowsPerSecond > 0 ? `${formatRows(task.rowsPerSecond)}/s` : '—',
            hint: task.status === 'running' ? '最近完成表的采样' : '未运行',
            icon: Activity,
          },
          {
            label: '预计剩余',
            value: remaining !== undefined ? formatDuration(remaining) : '—',
            hint: task.status === 'running' ? '按当前速率估算' : '不可估算',
            icon: Timer,
          },
          {
            label: '已运行',
            value: formatDuration(duration),
            hint: task.finishedAt
              ? `结束于 ${dayjs(task.finishedAt).format('MM-DD HH:mm')}`
              : '计时中',
            icon: Clock3,
          },
        ].map((item) => (
          <div key={item.label} className="border-r border-line px-3 py-2.5 last:border-r-0">
            <div className="flex items-center gap-1 text-2xs text-ink-3">
              <item.icon size={11} />
              {item.label}
            </div>
            <div className="mono mt-1 truncate text-sm font-semibold text-ink" title={item.value}>
              {item.value}
            </div>
            <div className="mt-0.5 truncate text-2xs text-ink-3">{item.hint}</div>
          </div>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!!detail.history?.length && <details className="border-b border-line px-4 py-3 text-xs">
          <summary className="cursor-pointer font-medium">执行历史（{detail.history.length}）</summary>
          <div className="mt-2 max-h-72 space-y-2 overflow-auto">
            {detail.history.map(run => <div key={run.id} className="space-y-1 rounded border border-line p-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={run.status} label={resultLabel(run)} />
                版本 {run.version} · {run.cleaningOnly ? '仅重试清洗' : run.retry ? '失败重试' : '执行迁移'}
                <span>{dayjs(run.startedAt).format('YYYY-MM-DD HH:mm:ss')} → {run.finishedAt ? dayjs(run.finishedAt).format('MM-DD HH:mm:ss') : '—'}</span>
                <Link to={'/logs?' + new URLSearchParams({ taskId: task.id, keyword: run.id })}>本次日志</Link>
              </div>
              <div>{run.cleaningOnly ? '未重复迁移' : '确认迁移 ' + formatRows(run.copiedRows) + ' 行'}
                {run.cleaningStatus && ' · ' + run.cleaningName + ' · ' + cleaningLabels[run.cleaningStatus]}
                {run.cleaningCounts && ' · 各语句影响行数 ' + run.cleaningCounts}</div>
              {run.errorMessage && <pre className="whitespace-pre-wrap break-all text-danger">{run.errorMessage}</pre>}
            </div>)}
          </div>
        </details>}
        <div className="border-b border-line px-3 py-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-medium text-ink">写入速率</span>
            <div className="flex flex-wrap items-center gap-1.5 text-2xs text-ink-3">
              <Tag bordered={false} className="!m-0 !text-2xs">
                {modeLabels[task.mode]}
              </Tag>
              <span className="font-mono">{task.options.concurrency} 并发</span>
              <span>·</span>
              <span className="font-mono">{formatRows(task.options.batchSize)} 行/批</span>
              {task.options.truncateTarget && <span className="text-warning">· 写入前清空</span>}
            </div>
          </div>
          {series.length > 0 ? (
            <ThroughputChart variant="live" data={series} height={200} />
          ) : (
            <EmptyState icon={Gauge} title="暂无速率采样" description="完成一张表后记录该表的平均速率" />
          )}
        </div>

        <div className="border-b border-line px-4 py-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-ink">对象进度</span>
            <span className="text-2xs text-ink-3">{task.tables.length} 个对象</span>
          </div>
          <div className="space-y-1">
            {detail.transfer && <div className="mb-2 break-words text-xs text-ink-2">
              <div>{detail.transfer.sourceTable ?? '源库查询'} → {detail.transfer.targetTable} · {({append:'追加',skip:'跳过重复',update:'更新重复',truncate:'清空后写入'})[detail.transfer.strategy]}</div>
              <div>{detail.transfer.mappings.map(m => m.source + ' → ' + m.target).join('，')}</div>
              {!!detail.transfer.conflictColumns.length && <div>冲突字段 {detail.transfer.conflictColumns.join('、')}</div>}
            </div>}
            {task.tables.map((table) => (
              <div
                key={`${table.schema}.${table.table}`}
                className="flex items-center gap-2 rounded border border-line bg-surface px-2 py-1.5"
              >
                <span className="mono min-w-0 flex-1 truncate text-xs text-ink-2">
                  <span className="text-ink-3">{table.schema}.</span>
                  {table.table}{table.customSql && <Tag bordered={false} className="ml-1">SQL 目标</Tag>}
                  {table.customWrite && <Tag bordered={false} className="ml-1">自定义写入</Tag>}
                </span>
                <span className="shrink-0 font-mono text-2xs text-ink-3">
                  {formatRows(table.copiedRows)} / {formatRows(table.estimatedRows)}
                </span>
                <div className="hidden h-1 w-20 overflow-hidden rounded-full bg-hover sm:block">
                  <div
                    className={`h-full rounded-full ${progressBarClass(table.status)}`}
                    style={{
                      width: `${table.estimatedRows > 0 ? Math.min(100, Math.round((table.copiedRows / table.estimatedRows) * 100)) : 0}%`,
                    }}
                  />
                </div>
                <StatusBadge status={table.status} />
              </div>
            ))}
          </div>
          {Boolean(detail.writes?.length) && (
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer text-ink-2">目标库写入 SQL（{detail.writes?.length}）</summary>
              {detail.writes?.map(write => (
                <div key={write.targetTable} className="mt-2">
                  <div className="text-ink-2">{write.targetTable}</div>
                  <pre className="mono mt-1 overflow-auto whitespace-pre-wrap break-words rounded bg-surface-2 p-2">{write.sql}</pre>
                </div>
              ))}
            </details>
          )}
          {Boolean(detail.queries?.length) && (
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer text-ink-2">自定义查询（{detail.queries?.length}）</summary>
              {detail.queries?.map((query, index) => (
                <div key={query.targetTable} className="mt-2">
                  <div className="text-ink-2">SQL {index + 1} → {query.targetTable}</div>
                  <pre className="mono mt-1 overflow-auto whitespace-pre-wrap break-words rounded bg-surface-2 p-2">{query.sql}</pre>
                </div>
              ))}
            </details>
          )}
        </div>

        <div className="px-4 py-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-ink">执行事件</span>
            <span className="text-2xs text-ink-3">新事件在上</span>
          </div>
          <div className="space-y-1.5">
            {[...events].reverse().map((event) => (
              <div key={event.id} className="flex items-start gap-2">
                <span className="mt-1.5 flex w-12 shrink-0 items-center gap-1 font-mono text-2xs text-ink-3">
                  {dayjs(event.at).format('HH:mm:ss')}
                </span>
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${eventLevelClass[event.level]}`}
                />
                <span
                  className={`min-w-0 whitespace-pre-wrap break-words text-xs leading-5 ${event.level === 'error' ? 'text-danger' : event.level === 'warn' ? 'text-warning' : 'text-ink-2'}`}
                >
                  {event.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
