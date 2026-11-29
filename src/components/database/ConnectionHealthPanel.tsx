import { useNavigate } from 'react-router-dom'
import { ArrowRight, Server } from 'lucide-react'
import dayjs from 'dayjs'
import { useConnections } from '@/hooks/useConnections'
import { useConnectionStore } from '@/stores/useConnectionStore'
import { StatusBadge } from '@/components/common/StatusBadge'
import { connectionStatusMap } from './connectionMeta'
import type { DatabaseConnection } from '@/types/connection'

function ConnectionLine({
  label,
  connection,
}: {
  label: string
  connection?: DatabaseConnection
}) {
  const navigate = useNavigate()
  if (!connection) {
    return (
      <button
        type="button"
        onClick={() => navigate('/connections')}
        className="flex w-full items-center justify-between rounded-md border border-dashed border-line-strong px-3 py-2.5 text-left transition-colors hover:border-accent hover:bg-accent-soft"
      >
        <span className="text-xs text-ink-3">{label}：未选择连接</span>
        <ArrowRight size={12} className="text-ink-3" />
      </button>
    )
  }

  const meta = connectionStatusMap[connection.status]
  return (
    <div className="rounded-md border border-line bg-surface-2 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Server size={13} className="shrink-0 text-ink-3" />
          <span className="truncate text-sm font-medium text-ink">{connection.name}</span>
          <span className="shrink-0 text-2xs text-ink-3">{label}</span>
        </div>
        <StatusBadge status={meta.status} label={meta.label} />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-2xs text-ink-3">
        <span className="truncate font-mono">{connection.host}</span>
        <span className="shrink-0 font-mono">
          {connection.latencyMs !== undefined ? `${connection.latencyMs} ms` : '—'}
        </span>
      </div>
      <div className="mt-1 text-2xs text-ink-3">
        {connection.serverVersion ?? '未检测'} · 最近检测{' '}
        {connection.lastCheckedAt ? dayjs(connection.lastCheckedAt).format('MM-DD HH:mm') : '—'}
      </div>
    </div>
  )
}

export function ConnectionHealthPanel() {
  const { data: connections = [], isLoading } = useConnections()
  const { activeSourceId, activeTargetId } = useConnectionStore()
  const source = connections.find((item) => item.id === activeSourceId)
  const target = connections.find((item) => item.id === activeTargetId)

  return (
    <section className="panel overflow-hidden">
      <div className="panel-header">
        <span className="panel-title">连接状态</span>
        <span className="text-2xs text-ink-3">
          {isLoading ? '加载中' : `${connections.length} 个连接`}
        </span>
      </div>
      <div className="space-y-2 p-3">
        <ConnectionLine label="源库" connection={source} />
        <div className="flex items-center justify-center gap-1.5 text-2xs text-ink-3">
          <span className="h-px w-8 bg-line" />
          迁移链路
          <span className="h-px w-8 bg-line" />
        </div>
        <ConnectionLine label="目标库" connection={target} />
      </div>
    </section>
  )
}
