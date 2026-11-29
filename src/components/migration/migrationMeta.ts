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
  schema: '结构迁移',
  data: '数据同步',
  index: '索引重建',
  validate: '数据校验',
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
  pause: { label: '暂停', icon: Pause, success: '任务已暂停' },
  resume: { label: '恢复', icon: Play, success: '任务已恢复' },
  cancel: { label: '取消', icon: XCircle, success: '任务已取消' },
  retry: { label: '重试', icon: RotateCcw, success: '任务已重新开始' },
}

const actionOrder: Record<LifecycleStatus, MigrationAction[]> = {
  running: ['pause', 'cancel'],
  paused: ['resume', 'cancel'],
  pending: ['start', 'cancel'],
  failed: ['retry'],
  cancelled: ['retry'],
  warning: [],
  success: [],
  idle: [],
}

export function availableActions(status: LifecycleStatus): MigrationAction[] {
  return actionOrder[status]
}

export function primaryAction(status: LifecycleStatus): MigrationAction | undefined {
  return actionOrder[status][0]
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

export const phaseSteps = ['结构迁移', '数据同步', '索引重建', '数据校验'] as const

export function phaseStepIndex(phase: MigrationPhase): number {
  if (phase === 'schema') return 0
  if (phase === 'data') return 1
  if (phase === 'index') return 2
  if (phase === 'validate') return 3
  if (phase === 'done') return phaseSteps.length
  if (phase === 'failed') return 1
  if (phase === 'paused') return 1
  return 0
}
