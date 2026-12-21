import { Button, Spin } from 'antd'
import { Activity, RefreshCw } from 'lucide-react'
import type { MonitorTaskSnapshot } from '@/types/migration'
import { EmptyState } from '@/components/common/EmptyState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatRows, phaseLabels, progressBarClass, resultLabel } from './migrationMeta'

interface MonitorTaskListProps {
  tasks: MonitorTaskSnapshot[]
  selectedId?: string
  loading?: boolean
  refreshing?: boolean
  onSelect: (id: string) => void
  onRefresh: () => void
}

export function MonitorTaskList({
  tasks,
  selectedId,
  loading,
  refreshing,
  onSelect,
  onRefresh,
}: MonitorTaskListProps) {
  return (
    <section className="panel flex min-h-[420px] min-w-0 flex-col overflow-hidden lg:min-h-0">
      <div className="panel-header">
        <div className="flex min-w-0 items-center gap-2">
          <Activity size={14} className="shrink-0 text-accent" />
          <span className="panel-title">迁移任务</span>
          <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-2xs text-ink-3">
            {tasks.length}
          </span>
        </div>
        <Button
          type="text"
          size="small"
          aria-label="刷新监控数据"
          icon={<RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />}
          onClick={onRefresh}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {loading ? (
          <div className="flex h-full min-h-[220px] items-center justify-center">
            <Spin size="small" />
          </div>
        ) : tasks.length === 0 ? (
          <EmptyState icon={Activity} title="没有符合当前筛选的任务" />
        ) : (
          <div className="space-y-1">
            {tasks.map((task) => {
              const active = task.id === selectedId
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onSelect(task.id)}
                  aria-pressed={active}
                  className={`w-full rounded-md border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-accent/30 bg-accent-soft'
                      : 'border-transparent hover:border-line hover:bg-hover'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate text-xs font-medium ${active ? 'text-accent' : 'text-ink'}`}>
                      {task.name}
                    </span>
                    <StatusBadge status={task.status} label={resultLabel(task)} />
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-hover">
                      <div
                        className={`h-full rounded-full transition-[width] duration-500 ${progressBarClass(task.status)}`}
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>
                    <span className="w-8 shrink-0 text-right font-mono text-2xs text-ink-2">
                      {task.progress}%
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-2xs text-ink-3">
                    <span className="truncate">{phaseLabels[task.phase]}</span>
                    <span className="shrink-0 font-mono">
                      {formatRows(task.copiedRows)} / {formatRows(task.totalRows)}
                    </span>
                  </div>
                  {task.status === 'running' && (
                    <div className="mt-0.5 font-mono text-2xs text-running">
                      {formatRows(task.rowsPerSecond)} 行/秒
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
