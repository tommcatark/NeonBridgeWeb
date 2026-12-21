import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { App as AntdApp, Alert, Button, Segmented, Tooltip } from 'antd'
import { ListChecks, RefreshCw } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { MonitorTaskList } from '@/components/migration/MonitorTaskList'
import { MigrationDetailPanel } from '@/components/migration/MigrationDetailPanel'
import { actionMeta } from '@/components/migration/migrationMeta'
import { useMigrationDetail, useMigrationMutations, useMonitorOverview } from '@/hooks/useMigrations'
import { useMigrationStore } from '@/stores/useMigrationStore'
import type { MigrationAction } from '@/types/migration'

const statusFilters = [
  { value: 'all', label: '所有任务' },
  { value: 'pending', label: '新建' },
  { value: 'running', label: '运行中' },
  { value: 'success', label: '运行成功' },
  { value: 'failed', label: '运行失败' },
] as const

type StatusFilter = (typeof statusFilters)[number]['value']

export default function MonitoringPage() {
  const navigate = useNavigate()
  const { message, modal } = AntdApp.useApp()
  const { data, isLoading, isFetching, error, refetch } = useMonitorOverview()
  const { selectedTaskId, setSelectedTaskId } = useMigrationStore()
  const { action } = useMigrationMutations()

  const [filter, setFilter] = useState<StatusFilter>('all')
  const tasks = (data?.tasks ?? []).filter((task) =>
    filter === 'all' || (task.status === filter && (filter !== 'pending' || !task.queued)),
  )
  const activeId =
    tasks.find((task) => task.id === selectedTaskId)?.id ?? tasks[0]?.id

  const detailQuery = useMigrationDetail(activeId, false, false)

  const handleAction = (next: MigrationAction) => {
    const task = detailQuery.data?.task
    if (!activeId || task?.id !== activeId) return
    const id = activeId
    const executeAction = async () => {
      try {
        await action.mutateAsync({ id, action: next, version: task.version })
        message.success(`已提交${actionMeta[next].label}请求`)
      } catch (mutationError) {
        message.error(mutationError instanceof Error ? mutationError.message : '任务操作失败')
      }
    }

    const writesData = next === 'start' || next === 'resume' || next === 'retry'
    const rerun = next === 'start' && (task.version ?? 1) > 1 && !task.options.truncateTarget
    if (next !== 'cancel' && !rerun && !(writesData && task.options.truncateTarget)) {
      void executeAction()
      return
    }

    modal.confirm({
      title: `确认${actionMeta[next].label}当前迁移任务？`,
      content: next === 'cancel' ? '已提交的表会保留，正在复制的表会尽快回滚。'
        : rerun ? `将按新配置向「${task.targetName}」追加数据。之前写入的行仍在，可能重复写入或出现主键冲突。`
        : `执行时会先清空「${task.targetName}」中尚未完成的目标表。`,
      okText: '确认',
      okButtonProps: { danger: true },
      cancelText: '返回',
      onOk: executeAction,
    })
  }

  const refresh = () => {
    void refetch()
    if (activeId) void detailQuery.refetch()
  }

  return (
    <div className="flex min-h-full flex-col px-3 py-3 sm:px-5 sm:py-4">
      <PageHeader
        title="迁移监控"
        description="查看真实执行状态、表级提交进度与失败原因"
        actions={
          <>
            <Tooltip title="刷新监控数据">
              <Button
                icon={<RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />}
                onClick={refresh}
                aria-label="刷新监控数据"
              />
            </Tooltip>
            <Button icon={<ListChecks size={13} />} onClick={() => navigate('/migrations')}>
              任务列表
            </Button>
          </>
        }
      />

      <div className="overflow-x-auto">
        <Segmented aria-label="任务状态" value={filter} options={[...statusFilters]} onChange={setFilter} />
      </div>

      {error && (
        <Alert
          className="mt-3"
          type="error"
          showIcon
          message="监控数据加载失败"
          description={error.message}
          action={<Button size="small" onClick={() => void refetch()}>重试</Button>}
        />
      )}

      <div className="mt-3 grid min-h-0 flex-1 items-start gap-3 lg:grid-cols-[300px_minmax(0,1fr)]">
        <MonitorTaskList
          tasks={tasks}
          selectedId={activeId}
          loading={isLoading}
          refreshing={isFetching}
          onSelect={setSelectedTaskId}
          onRefresh={refresh}
        />
        <MigrationDetailPanel
          detail={detailQuery.data}
          loading={detailQuery.isLoading}
          refreshing={detailQuery.isFetching}
          error={detailQuery.error}
          actionPending={action.isPending ? action.variables?.action : undefined}
          onAction={handleAction}
          onRefresh={() => void detailQuery.refetch()}
        />
      </div>
    </div>
  )
}
