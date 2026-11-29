import { Button, Spin } from 'antd'
import { RefreshCw, ShieldCheck } from 'lucide-react'
import dayjs from 'dayjs'
import type { ValidationRun } from '@/types/validation'
import { EmptyState } from '@/components/common/EmptyState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatRows } from '@/components/migration/migrationMeta'
import { validationModeLabels } from './validationMeta'

interface ValidationRunListProps {
  runs: ValidationRun[]
  selectedId?: string
  loading?: boolean
  refreshing?: boolean
  onSelect: (id: string) => void
  onRefresh: () => void
}

export function ValidationRunList({
  runs,
  selectedId,
  loading,
  refreshing,
  onSelect,
  onRefresh,
}: ValidationRunListProps) {
  return (
    <section className="panel flex min-h-[420px] min-w-0 flex-col overflow-hidden lg:min-h-0">
      <div className="panel-header">
        <div className="flex min-w-0 items-center gap-2">
          <ShieldCheck size={14} className="shrink-0 text-accent" />
          <span className="panel-title">校验记录</span>
          <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-2xs text-ink-3">
            {runs.length}
          </span>
        </div>
        <Button
          type="text"
          size="small"
          aria-label="刷新校验记录"
          icon={<RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />}
          onClick={onRefresh}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {loading ? (
          <div className="flex h-full min-h-[220px] items-center justify-center">
            <Spin size="small" />
          </div>
        ) : runs.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="暂无校验记录" description="运行一次数据校验查看比对结果" />
        ) : (
          <div className="space-y-1">
            {runs.map((run) => {
              const active = run.id === selectedId
              return (
                <button
                  key={run.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(run.id)}
                  className={`w-full rounded-md border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-accent/30 bg-accent-soft'
                      : 'border-transparent hover:border-line hover:bg-hover'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate text-xs font-medium ${active ? 'text-accent' : 'text-ink'}`}>
                      {run.taskName}
                    </span>
                    <StatusBadge status={run.status} />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 font-mono text-2xs text-ink-3">
                    <span className="truncate">{validationModeLabels[run.mode]}</span>
                    <span>
                      {run.summary.diffRows > 0 ? (
                        <span className="text-warning">{formatRows(run.summary.diffRows)} 行差异</span>
                      ) : (
                        <span className="text-success">无差异</span>
                      )}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-2xs text-ink-3">
                    <span>{dayjs(run.createdAt).format('MM-DD HH:mm')}</span>
                    <span className="font-mono">{run.tables.length} 个对象</span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
