import { Pause, Play, RotateCcw, XCircle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { LifecycleStatus } from '@/types/common'
import type {
  MigrationAction,
  MigrationMode,
  MigrationPhase,
  MigrationTask,
} from '@/types/migration'

export const phaseLabels: Record<MigrationPhase, string> = {
  queued: '待启动',
  schema: '准备迁移',
  data: '数据迁移',
  cleaning: '数据清洗',
  index: '历史阶段',
  validate: '历史阶段',
  done: '已完成',
  failed: '执行失败',
  paused: '已暂停',
  cancelled: '已取消',
}

export const modeLabels: Record<MigrationMode, string> = {
  full: '全量',
  incremental: '增量',
}

export const actionMeta: Record<
  MigrationAction,
  { label: string; icon: LucideIcon; success: string }
> = {
  start: { label: '启动', icon: Play, success: '任务已启动' },
  rerun: { label: '再次执行', icon: Play, success: '已开始新一轮迁移' },
  pause: { label: '暂停', icon: Pause, success: '任务已暂停' },
  resume: { label: '恢复', icon: Play, success: '任务已恢复' },
  cancel: { label: '取消', icon: XCircle, success: '任务已取消' },
  retry: { label: '重试', icon: RotateCcw, success: '任务已重新开始' },
}

const actionOrder: Record<LifecycleStatus, MigrationAction[]> = {
  running: ['pause', 'cancel'],
  paused: ['resume', 'cancel'],
  pending: ['start', 'cancel'],
  failed: ['retry', 'rerun'],
  cancelled: ['retry', 'rerun'],
  warning: ['rerun'],
  success: ['rerun'],
  idle: [],
}

export function availableActions(status: LifecycleStatus): MigrationAction[] {
  return actionOrder[status]
}

const rowFormatter = new Intl.NumberFormat('zh-CN')

export const formatRows = (value: number) => rowFormatter.format(value)

export function formatDuration(seconds?: number): string {
  if (seconds === undefined) return '—'
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) {
    const rest = Math.round(seconds % 60)
    return rest > 0 ? `${minutes}m ${rest}s` : `${minutes}m`
  }
  const hours = Math.floor(minutes / 60)
  const restMinutes = minutes % 60
  return restMinutes > 0 ? `${hours}h ${restMinutes}m` : `${hours}h`
}

export function taskDurationSeconds(task: MigrationTask): number | undefined {
  if (!task.startedAt) return undefined
  const end = task.finishedAt ? new Date(task.finishedAt).getTime() : Date.now()
  return Math.max(0, (end - new Date(task.startedAt).getTime()) / 1000)
}

export function remainingSeconds(task: MigrationTask): number | undefined {
  if (task.status !== 'running' || task.rowsPerSecond <= 0) return undefined
  return Math.max(0, Math.round((task.totalRows - task.copiedRows) / task.rowsPerSecond))
}

export function progressBarClass(status: LifecycleStatus): string {
  if (status === 'failed') return 'bg-danger'
  if (status === 'warning') return 'bg-warning'
  if (status === 'success') return 'bg-success'
  if (status === 'paused') return 'bg-warning'
  if (status === 'cancelled') return 'bg-ink-3'
  return 'bg-running'
}

export const cleaningLabels = {
  pending: '未执行', running: '清洗中', success: '清洗成功', failed: '清洗失败', unknown: '清洗结果待核对',
}

export function batchBusy(task: MigrationTask) {
  return Boolean(task.queued || task.status === 'running' || task.status === 'paused')
}

export function resultLabel(task: Pick<MigrationTask, 'cleaningStatus' | 'queued'>) {
  if (task.queued) return '已排队'
  if (task.cleaningStatus === 'failed') return '部分成功'
  if (task.cleaningStatus === 'unknown') return '待核对'
  if (task.cleaningStatus === 'running') return '清洗中'
}

export function retryCleaning(task: MigrationTask) {
  return task.cleaningStatus === 'failed' || task.cleaningOnly
}

export function actionWarning(task: MigrationTask, action: MigrationAction) {
  if (action === 'cancel') return '已提交的数据会保留，未执行的清洗将取消。'
  if (action === 'pause') return
  if (action === 'retry' && retryCleaning(task)) {
    return '仅在「' + task.cleaningName + '」重试清洗，不会重复写入迁移数据。'
  }
  const table = task.tables.length === 1 ? task.tables[0] : undefined
  const dest = task.targetName + (table ? ' / ' + table.schema + '.' + table.table : '')
  const full = action === 'rerun'
  const update = table?.strategy === 'update'
  if (!full && !(action === 'start' && (task.version ?? 1) > 1) && !task.options.truncateTarget && !update) return
  const warning = task.options.truncateTarget ? '写入前会清空目标表，即使源数据为空。'
    : update ? '将覆盖已有行中映射的非冲突字段。'
    : table?.strategy === 'skip' ? '遇到指定键重复时保留原记录。'
    : '追加可能重复写入或产生主键冲突。'
  return (full ? '本次会从头读取源数据。' : '') + '写入「' + dest + '」。' + warning +
    (task.cleaningName ? '迁移成功后会在「' + task.cleaningName + '」自动清洗。' : '')
}
