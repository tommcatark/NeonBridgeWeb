import type { LifecycleStatus } from '@/types/common'
import type { ConnectionStatus } from '@/types/connection'

export const connectionStatusMap: Record<
  ConnectionStatus,
  { status: LifecycleStatus; label: string }
> = {
  connected: { status: 'success', label: '已连接' },
  disconnected: { status: 'idle', label: '未连接' },
  error: { status: 'failed', label: '连接失败' },
  testing: { status: 'running', label: '检测中' },
}

export const sslModeLabels = {
  disable: 'disable（不推荐生产）',
  require: 'require',
  'verify-ca': 'verify-ca',
  'verify-full': 'verify-full',
} as const
