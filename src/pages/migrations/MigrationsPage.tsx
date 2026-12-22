import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { App as AntdApp, Button, Drawer, Input, Segmented, Tooltip } from 'antd'
import {
  Activity,
  CircleAlert,
  ListChecks,
  Plus,
  RefreshCw,
  Rows3,
  Search,
  TriangleAlert,
} from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { StatCard } from '@/components/common/StatCard'
import { MigrationDetailPanel } from '@/components/migration/MigrationDetailPanel'
import { EmptyState } from '@/components/common/EmptyState'
import { CreateMigrationModal } from '@/components/migration/CreateMigrationModal'
import { MigrationBatchPanel } from '@/components/migration/MigrationBatchPanel'
import { MigrationTaskTable } from '@/components/migration/MigrationTaskTable'
import { actionMeta, actionWarning } from '@/components/migration/migrationMeta'
import { useMigrationDetail, useMigrationMutations, useMigrations } from '@/hooks/useMigrations'
import { useConnectionStore } from '@/stores/useConnectionStore'
import type { MigrationAction, MigrationDraft, MigrationTask, MigrationTaskDetail } from '@/types/migration'

type StatusFilter = 'all' | 'running' | 'pending' | 'paused' | 'finished' | 'failed'

const compactFormatter = new Intl.NumberFormat('zh-CN', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

const filterOptions = [
  { label: '全部', value: 'all' },
  { label: '运行中', value: 'running' },
  { label: '待启动', value: 'pending' },
  { label: '已暂停', value: 'paused' },
  { label: '已完成', value: 'finished' },
  { label: '异常', value: 'failed' },
]

export default function MigrationsPage() {
  const { message, modal } = AntdApp.useApp()
  const { data: tasks = [], isLoading, isFetching, refetch, error } = useMigrations()
  const { create, update, action, remove } = useMigrationMutations()
  const [editing, setEditing] = useState<MigrationTaskDetail>()
  const [copying, setCopying] = useState(false)
  const { activeSourceId, activeTargetId } = useConnectionStore()
  const [detailId, setDetailId] = useState<string>()
  const detailQuery = useMigrationDetail(detailId)
  const [params, setParams] = useSearchParams()
  const modalOpen = params.get('new') === '1'
  const setModalOpen = (open: boolean) => {
    const next = new URLSearchParams(params)
    if (open) next.set('new', '1')
    else next.delete('new')
    setParams(next, { replace: true })
  }
  const [selected, setSelected] = useState<string[]>([])
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [keyword, setKeyword] = useState('')

  const metrics = useMemo(() => {
    const running = tasks.filter((task) => task.status === 'running').length
    const failed = tasks.filter((task) => task.status === 'failed').length
    const copied = tasks.reduce((total, task) => total + task.copiedRows, 0)
    return { total: tasks.length, running, failed, copied }
  }, [tasks])

  const filteredTasks = useMemo(() => {
    const normalized = keyword.trim().toLowerCase()
    return tasks.filter((task) => {
      const matchesKeyword =
        !normalized ||
        `${task.name} ${task.sourceName} ${task.targetName} ${task.id}`
          .toLowerCase()
          .includes(normalized)
      if (!matchesKeyword) return false
      if (statusFilter === 'all') return true
      if (statusFilter === 'finished') return ['success', 'warning'].includes(task.status)
      if (statusFilter === 'failed') return ['failed', 'cancelled'].includes(task.status)
      return task.status === statusFilter
    })
  }, [tasks, keyword, statusFilter])

  const handleDelete = (task: MigrationTask) => {
    modal.confirm({
      title: `删除迁移任务「${task.name}」？`,
      content: '任务记录与进度将一并移除，该操作不可撤销。目标端已写入的数据不会被删除。',
      okText: '删除任务',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await remove.mutateAsync(task.id)
        setSelected(ids => ids.filter(id => id !== task.id))
          message.success('迁移任务已删除')
        } catch (deleteError) {
          message.error(deleteError instanceof Error ? deleteError.message : '删除失败')
        }
      },
    })
  }

  const handleAction = (next: MigrationAction, task = detailQuery.data?.task) => {
    if (!task || action.isPending) return
    const submit = async () => {
      try {
        await action.mutateAsync({ id: task.id, action: next, version: task.version })
        message.success(`已提交${actionMeta[next].label}请求`)
      } catch (error) {
        message.error(error instanceof Error ? error.message : '迁移动作提交失败')
      }
    }
    const warning = actionWarning(task, next)
    if (warning) {
      modal.confirm({
        title: `确认${actionMeta[next].label}迁移任务「${task.name}」？`,
        content: warning,
        okText: '确认执行', cancelText: '返回',
        okButtonProps: { danger: true },
        onOk: submit,
      })
      return
    }
    void submit()
  }

  const saveTask = async (draft: MigrationDraft) => {
    try {
      if (editing && editing.task.version === undefined) throw new Error('任务缺少版本号，请刷新详情后重试')
      const task = editing && !copying
        ? await update.mutateAsync({ id: editing.task.id, draft, version: editing.task.version! })
        : await create.mutateAsync(draft)
      if (editing) setEditing(undefined)
      else setModalOpen(false)
      setDetailId(task.id)
      message.success(copying ? '已创建任务副本' : editing ? '修改已保存，任务待启动' : '迁移任务已创建')
      setCopying(false)
    } catch (saveError) {
      message.error(saveError instanceof Error ? saveError.message : '保存迁移任务失败')
    }
  }

  return (
    <div className="flex min-h-full flex-col px-3 py-3 sm:px-5 sm:py-4">
      <PageHeader
        title="迁移任务"
        description="在 PostgreSQL 与 Neon 之间双向迁移，创建任务时可交换源库和目标库。"
        actions={
          <>
            <Tooltip title="刷新任务列表">
              <Button
                icon={<RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />}
                onClick={() => void refetch()}
                aria-label="刷新任务列表"
              />
            </Tooltip>
            <Button
              type="primary"
              icon={<Plus size={13} />}
              onClick={() => setModalOpen(true)}
            >
              新建迁移
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="迁移任务总数"
          value={String(metrics.total)}
          icon={ListChecks}
          hint="含历史任务"
        />
        <StatCard
          title="运行中任务"
          value={String(metrics.running)}
          icon={Activity}
          hint="每 2 秒刷新进度"
        />
        <StatCard
          title="累计迁移行数"
          value={compactFormatter.format(metrics.copied)}
          unit="行"
          icon={Rows3}
          hint="含历史已写入数据"
        />
        <StatCard
          title="失败任务"
          value={String(metrics.failed)}
          icon={TriangleAlert}
          hint={metrics.failed > 0 ? '需要重试或排查' : '当前无失败任务'}
        />
      </div>

      {error && (
        <div className="mt-3">
          <EmptyState
            icon={CircleAlert}
            title="任务列表加载失败"
            description={error.message}
            action={<Button size="small" onClick={() => void refetch()}>重试</Button>}
          />
        </div>
      )}

      <section className="panel mt-3 overflow-hidden">
        <div className="panel-header h-auto flex-wrap gap-2 py-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Segmented
              size="small"
              value={statusFilter}
              options={filterOptions}
              onChange={(value) => { setStatusFilter(value as StatusFilter); setSelected([]) }}
            />
            <span className="font-mono text-2xs text-ink-3">
              {filteredTasks.length} / {tasks.length}
            </span>
          </div>
          <Input
            value={keyword}
            onChange={(event) => { setKeyword(event.target.value); setSelected([]) }}
            allowClear
            size="small"
            className="w-[220px]"
            prefix={<Search size={12} className="text-ink-3" />}
            placeholder="搜索任务名、连接或 ID"
            aria-label="搜索迁移任务"
          />
        </div>

        {!error && <MigrationBatchPanel tasks={tasks} selected={selected}
          clear={() => setSelected([])} openTask={setDetailId} />}
        {!error && (
          <MigrationTaskTable
            selected={selected}
            onSelect={setSelected}
            tasks={filteredTasks}
            loading={isLoading}
            deletePendingId={remove.isPending ? remove.variables : undefined}
            emptyState={
              <EmptyState
                icon={ListChecks}
                title={tasks.length === 0 ? '还没有迁移任务' : '没有匹配的任务'}
                description={
                  tasks.length === 0
                    ? '选择源库和目标库，为一张目标表配置字段映射'
                    : '调整筛选条件或搜索关键字后再试'
                }
                action={
                  tasks.length === 0 ? (
                    <Button type="primary" size="small" onClick={() => setModalOpen(true)}>
                      新建迁移
                    </Button>
                  ) : undefined
                }
              />
            }
            onDelete={handleDelete}
            onExecute={(task, next) => handleAction(next, task)}
            onOpenDetail={(task) => setDetailId(task.id)}
          />
        )}
      </section>

      <Drawer title="迁移任务详情" open={Boolean(detailId)} width="min(920px, 100vw)" onClose={() => setDetailId(undefined)}>
        <MigrationDetailPanel
          detail={detailQuery.data}
          loading={detailQuery.isLoading}
          refreshing={detailQuery.isFetching}
          error={detailQuery.error}
          actionPending={action.isPending ? action.variables?.action : undefined}
          onAction={handleAction}
          onEdit={() => { setCopying(false); setEditing(detailQuery.data) }}
          onCopy={() => {
            const detail = detailQuery.data
            if (!detail) return
            setCopying(true)
            setEditing({ ...detail, task: { ...detail.task, name: detail.task.name.slice(0, 248) + ' - 副本' } })
          }}
          onRefresh={() => void detailQuery.refetch()}
        />
      </Drawer>

      <CreateMigrationModal
        key={editing?.task.id ?? 'new'}
        open={modalOpen || Boolean(editing)}
        editing={editing}
        copying={copying}
        submitting={create.isPending || update.isPending}
        defaultSourceId={activeSourceId}
        defaultTargetId={activeTargetId}
        onCancel={() => { setCopying(false); editing ? setEditing(undefined) : setModalOpen(false) }}
        onSubmit={saveTask}
      />
    </div>
  )
}
