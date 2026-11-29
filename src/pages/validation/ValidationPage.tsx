import { useMemo, useState } from 'react'
import { App as AntdApp, Alert, Button, Tooltip } from 'antd'
import { GitCompareArrows, Play, RefreshCw, Rows3, ShieldCheck, TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { StatCard } from '@/components/common/StatCard'
import { ValidationRunList } from '@/components/validation/ValidationRunList'
import { ValidationDetailPanel } from '@/components/validation/ValidationDetailPanel'
import { RunValidationModal } from '@/components/validation/RunValidationModal'
import { useValidationMutations, useValidationRun, useValidationRuns } from '@/hooks/useValidation'
import { useMigrations } from '@/hooks/useMigrations'
import type { ValidationMode } from '@/types/validation'

const rowFormatter = new Intl.NumberFormat('zh-CN')

export default function ValidationPage() {
  const { message } = AntdApp.useApp()
  const { data: runs = [], isLoading, isFetching, error, refetch } = useValidationRuns()
  const { data: tasks = [] } = useMigrations()
  const { start } = useValidationMutations()
  const [selectedId, setSelectedId] = useState<string>()
  const [modalOpen, setModalOpen] = useState(false)

  const activeId = runs.find((run) => run.id === selectedId)?.id ?? runs[0]?.id
  const detailQuery = useValidationRun(activeId)

  const metrics = useMemo(() => {
    const finished = runs.filter((run) => ['success', 'warning', 'failed'].includes(run.status))
    const passed = finished.filter((run) => run.status === 'success').length
    const failed = runs.filter((run) => ['failed', 'warning'].includes(run.status)).length
    return {
      total: runs.length,
      passRate: finished.length ? Math.round((passed / finished.length) * 100) : 0,
      latestDiff: runs[0]?.summary.diffRows ?? 0,
      failed,
    }
  }, [runs])

  const handleStart = (taskId: string, mode: ValidationMode) => {
    start.mutate(
      { taskId, mode },
      {
        onSuccess: (run) => {
          setModalOpen(false)
          setSelectedId(run.id)
          message.success('数据校验已启动')
        },
        onError: (mutationError) => message.error(mutationError.message),
      },
    )
  }

  return (
    <div className="flex min-h-full flex-col px-3 py-3 sm:px-5 sm:py-4">
      <PageHeader
        title="数据校验"
        description="对比源库与 Neon 的行数、主键与内容差异，确认迁移结果可信"
        actions={
          <>
            <Tooltip title="刷新校验记录">
              <Button
                icon={<RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />}
                onClick={() => {
                  void refetch()
                  void detailQuery.refetch()
                }}
                aria-label="刷新校验记录"
              />
            </Tooltip>
            <Button type="primary" icon={<Play size={13} />} onClick={() => setModalOpen(true)}>
              运行校验
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="校验任务"
          value={String(metrics.total)}
          icon={ShieldCheck}
          hint="含历史校验记录"
        />
        <StatCard
          title="校验通过率"
          value={`${metrics.passRate}%`}
          icon={GitCompareArrows}
          hint="仅统计已结束的校验"
        />
        <StatCard
          title="最近差异行数"
          value={rowFormatter.format(metrics.latestDiff)}
          unit="行"
          icon={Rows3}
          hint={metrics.latestDiff > 0 ? '存在内容差异，建议复核' : '最近一次校验无差异'}
        />
        <StatCard
          title="异常校验"
          value={String(metrics.failed)}
          icon={TriangleAlert}
          hint="失败或存在差异"
        />
      </div>

      {error && (
        <Alert
          className="mt-3"
          type="error"
          showIcon
          message="校验记录加载失败"
          description={error.message}
          action={<Button size="small" onClick={() => void refetch()}>重试</Button>}
        />
      )}

      <div className="mt-3 grid min-h-0 flex-1 items-start gap-3 lg:grid-cols-[300px_minmax(0,1fr)]">
        <ValidationRunList
          runs={runs}
          selectedId={activeId}
          loading={isLoading}
          refreshing={isFetching}
          onSelect={setSelectedId}
          onRefresh={() => {
            void refetch()
            void detailQuery.refetch()
          }}
        />
        <ValidationDetailPanel
          run={detailQuery.data}
          loading={detailQuery.isLoading}
          refreshing={detailQuery.isFetching}
          error={detailQuery.error}
          onRefresh={() => void detailQuery.refetch()}
        />
      </div>

      <RunValidationModal
        open={modalOpen}
        submitting={start.isPending}
        tasks={tasks}
        defaultTaskId={activeId ? runs.find((run) => run.id === activeId)?.taskId : undefined}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleStart}
      />
    </div>
  )
}
