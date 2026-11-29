import type { LifecycleStatus } from '@/types/common'

const statusStyles: Record<LifecycleStatus, { label: string; className: string; dot: string }> = {
  idle: {
    label: '空闲',
    className: 'border-line bg-surface-2 text-ink-3',
    dot: 'bg-ink-3',
  },
  pending: {
    label: '待启动',
    className: 'border-line bg-surface-2 text-ink-2',
    dot: 'bg-ink-3',
  },
  running: {
    label: '运行中',
    className: 'border-running/25 bg-running/10 text-running',
    dot: 'bg-running animate-pulse',
  },
  paused: {
    label: '已暂停',
    className: 'border-warning/25 bg-surface-2 text-ink-2',
    dot: 'bg-warning',
  },
  success: {
    label: '已完成',
    className: 'border-success/25 bg-success/10 text-success',
    dot: 'bg-success',
  },
  warning: {
    label: '警告',
    className: 'border-warning/25 bg-warning/10 text-warning',
    dot: 'bg-warning',
  },
  failed: {
    label: '失败',
    className: 'border-danger/25 bg-danger/10 text-danger',
    dot: 'bg-danger',
  },
  cancelled: {
    label: '已取消',
    className: 'border-line bg-surface-2 text-ink-3',
    dot: 'bg-ink-3',
  },
}

interface StatusBadgeProps {
  status: LifecycleStatus
  label?: string
  className?: string
}

export function StatusBadge({ status, label, className = '' }: StatusBadgeProps) {
  const config = statusStyles[status]
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-1.5 py-px text-2xs font-medium leading-4 ${config.className} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {label ?? config.label}
    </span>
  )
}
