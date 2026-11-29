import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { App as AntdApp, Avatar, Badge, Button, Divider, Dropdown, Tooltip } from 'antd'
import {
  Bell,
  ChevronDown,
  CircleUserRound,
  Command,
  KeyRound,
  LogOut,
  Moon,
  Plus,
  Server,
  Settings,
  Sun,
  SquareTerminal,
} from 'lucide-react'
import { useTheme } from '@/hooks/useTheme'
import { apiConfig } from '@/services/api/client'
import { useConnections } from '@/hooks/useConnections'
import { useConnectionStore } from '@/stores/useConnectionStore'
import type { DatabaseConnection } from '@/types/connection'

const dotByStatus: Record<string, string> = {
  connected: 'bg-success',
  disconnected: 'bg-ink-3',
  error: 'bg-danger',
  testing: 'bg-running animate-pulse',
}

function ConnectionChip({ label, connection }: { label: string; connection?: DatabaseConnection }) {
  const navigate = useNavigate()
  const status = connection?.status ?? 'disconnected'
  return (
    <Tooltip
      title={
        connection
          ? `${connection.name} · ${connection.host}（Mock 状态，未建立真实连接）`
          : `${label}尚未选择，请在连接管理中设置`
      }
    >
      <button
        type="button"
        onClick={() => navigate('/connections')}
        className="flex max-w-[168px] items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2 py-1 text-2xs text-ink-2 transition-colors hover:border-line-strong"
      >
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotByStatus[status]}`} />
        <span className="shrink-0 text-ink-3">{label}</span>
        <span className="truncate font-mono">{connection?.name ?? '未选择'}</span>
      </button>
    </Tooltip>
  )
}

export function TopBar() {
  const navigate = useNavigate()
  const { message } = AntdApp.useApp()
  const { resolvedTheme, toggleTheme } = useTheme()
  const { data: connections = [] } = useConnections()
  const { activeSourceId, activeTargetId } = useConnectionStore()
  const source = connections.find((item) => item.id === activeSourceId)
  const target = connections.find((item) => item.id === activeTargetId)

  useEffect(() => {
    const openSqlWorkspace = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        navigate('/sql')
      }
    }
    window.addEventListener('keydown', openSqlWorkspace)
    return () => window.removeEventListener('keydown', openSqlWorkspace)
  }, [navigate])

  const userMenu = {
    items: [
      { key: 'account', icon: <CircleUserRound size={13} />, label: '账号设置' },
      { key: 'token', icon: <KeyRound size={13} />, label: 'API 令牌' },
      { type: 'divider' as const },
      { key: 'settings', icon: <Settings size={13} />, label: '系统设置' },
      { key: 'logout', icon: <LogOut size={13} />, label: '退出登录', danger: true },
    ],
    onClick: ({ key }: { key: string }) => {
      if (key === 'settings') navigate('/settings')
      if (key === 'account') navigate('/settings')
      if (key === 'token') message.info('API 令牌功能将在后端接入后开放')
      if (key === 'logout') message.info('当前为 Mock 演示环境，无需退出登录')
    },
  }

  return (
    <header className="flex h-[52px] min-w-0 shrink-0 items-center gap-2 border-b border-line bg-surface/90 px-3 backdrop-blur">
      <button
        type="button"
        onClick={() => navigate('/settings')}
        className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-hover"
        aria-label="打开工作空间设置"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-line bg-surface-2 text-ink-2">
          <Server size={13} />
        </span>
        <span className="hidden truncate text-sm font-medium text-ink sm:block">默认工作空间</span>
        <span className="hidden rounded border border-line bg-surface-2 px-1 py-px font-mono text-2xs uppercase text-ink-3 md:block">
          dev
        </span>
        <ChevronDown size={12} className="hidden shrink-0 text-ink-3 sm:block" />
      </button>

      <button
        type="button"
        className="ml-1 hidden h-7 w-[240px] items-center gap-2 rounded-md border border-line bg-surface-2 px-2 text-xs text-ink-3 transition-colors hover:border-line-strong hover:text-ink-2 2xl:flex"
        onClick={() => navigate('/sql')}
        aria-label="快速打开数据查询，快捷键 Ctrl 或 Command 加 K"
      >
        <SquareTerminal size={12} />
        <span>快速打开数据查询</span>
        <span className="ml-auto flex items-center gap-0.5">
          <span className="kbd">
            <Command size={8} />
          </span>
          <span className="kbd">K</span>
        </span>
      </button>

      <div className="ml-auto flex min-w-0 shrink-0 items-center gap-1.5">
        <div className="hidden items-center gap-1.5 xl:flex">
          <ConnectionChip label="源库" connection={source} />
          <span className="text-2xs text-ink-3">→</span>
          <ConnectionChip label="Neon" connection={target} />
        </div>

        <Divider type="vertical" className="mx-1 hidden h-5 sm:block" />

        <Button
          type="primary"
          size="small"
          icon={<Plus size={13} />}
          aria-label="新建迁移"
          onClick={() => navigate('/migrations')}
        >
          <span className="hidden sm:inline">新建迁移</span>
        </Button>

        <Tooltip title="新建查询">
          <Button
            size="small"
            type="text"
            aria-label="新建查询"
            icon={<SquareTerminal size={15} />}
            onClick={() => navigate('/sql')}
          />
        </Tooltip>

        <Tooltip title={resolvedTheme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}>
          <Button
            size="small"
            type="text"
            aria-label="切换主题"
            icon={resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            onClick={toggleTheme}
          />
        </Tooltip>

        <Tooltip title={`通知 · ${apiConfig.useMock ? 'Mock 数据' : '已接入 API'}`}>
          <Badge dot offset={[-4, 4]} color="#0D9488">
            <Button
              size="small"
              type="text"
              aria-label="通知"
              icon={<Bell size={15} />}
              onClick={() => message.info('暂无新通知（Mock）')}
            />
          </Badge>
        </Tooltip>

        <Dropdown menu={userMenu} trigger={['click']} placement="bottomRight">
          <button
            type="button"
            className="ml-0.5 flex items-center gap-2 rounded-md py-0.5 pl-0.5 pr-1 transition-colors hover:bg-hover"
          >
            <Avatar size={24} style={{ backgroundColor: '#0D9488', fontSize: 11, fontWeight: 600 }}>
              AD
            </Avatar>
            <div className="hidden text-left leading-none xl:block">
              <div className="text-xs font-medium text-ink">admin</div>
              <div className="mt-0.5 text-2xs text-ink-3">Owner</div>
            </div>
            <ChevronDown size={12} className="hidden text-ink-3 xl:block" />
          </button>
        </Dropdown>
      </div>
    </header>
  )
}
