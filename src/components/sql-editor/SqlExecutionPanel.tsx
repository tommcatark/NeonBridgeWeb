import { Alert, Spin } from 'antd'
import { CheckCircle2, Table2, TerminalSquare } from 'lucide-react'
import dayjs from 'dayjs'
import { EmptyState } from '@/components/common/EmptyState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { SqlResultGrid } from './SqlResultGrid'
import type { QueryExecution } from '@/types/sql'

interface SqlExecutionPanelProps {
  execution?: QueryExecution
  running: boolean
}

export function SqlExecutionPanel({ execution, running }: SqlExecutionPanelProps) {
  const result = execution?.result

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col bg-surface">
      <div className="flex h-10 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line px-3">
        <div className="flex items-center gap-2">
          <Table2 size={14} className="text-ink-3" />
          <span className="text-xs font-medium text-ink">执行结果</span>
          {running && <StatusBadge status="running" label="执行中" />}
          {!running && execution && (
            <StatusBadge status={execution.status === 'success' ? 'success' : 'failed'} label={execution.status === 'success' ? '成功' : '执行失败'} />
          )}
        </div>
        {execution && !running && (
          <div className="flex items-center gap-3 font-mono text-2xs text-ink-3">
            <span>{execution.durationMs} ms</span>
            {result && <span>{result.rowCount} 行</span>}
            {execution.affectedRows !== undefined && <span>影响 {execution.affectedRows} 行</span>}
            <span>{dayjs(execution.executedAt).format('HH:mm:ss')}</span>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto" aria-live="polite">
        {running ? (
          <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-3">
            <Spin size="small" />
            <span className="text-xs text-ink-3">正在通过后端 API 执行 SQL…</span>
          </div>
        ) : !execution ? (
          <EmptyState
            icon={TerminalSquare}
            title="准备执行查询"
            description="在上方编辑器编写 SQL，按 Ctrl / Cmd + Enter 执行"
          />
        ) : execution.status === 'error' ? (
          <Alert
            className="m-4"
            type="error"
            showIcon
            message="SQL 执行失败"
            description={<span className="mono whitespace-pre-wrap break-all">{execution.errorMessage}</span>}
          />
        ) : result ? (
          <SqlResultGrid result={result} />
        ) : (
          <div className="flex h-full min-h-[180px] flex-col items-center justify-center px-6 text-center">
            <CheckCircle2 size={24} className="text-success" />
            <h3 className="mt-3 text-sm font-medium text-ink">
              {execution.mocked ? 'Mock 执行完成' : '执行完成'}
            </h3>
            <p className="mt-1 text-xs text-ink-3">
              {execution.affectedRows !== undefined ? `影响行数：${execution.affectedRows}` : '语句已执行，无返回结果集'}
            </p>
            {execution.mocked && (
              <p className="mt-2 max-w-md text-2xs leading-5 text-warning">
                当前仅模拟执行状态，未对真实数据库执行任何数据或结构变更。
              </p>
            )}
          </div>
        )}
      </div>

      {result?.truncated && !running && (
        <div className="shrink-0 border-t border-line bg-warning/5 px-3 py-1.5 text-2xs text-warning">
          结果集已截断，本次返回 {result.rowCount} 行；请使用 LIMIT 或调整最大返回行数。
        </div>
      )}
    </section>
  )
}
