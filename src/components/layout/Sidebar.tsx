import { NavLink } from 'react-router-dom'
import { Tooltip } from 'antd'
import { ChevronsLeft, ChevronsRight, Database, Zap } from 'lucide-react'
import { navigationGroups } from '@/config/navigation'
import { getDataMode } from '@/services/api/client'
import { useSettings } from '@/hooks/useSettings'
import { useAppStore } from '@/stores/useAppStore'
import { layoutMetrics } from '@/theme/antdTheme'

const dataModeMeta = {
  mock: {
    label: 'MOCK',
    dot: 'text-warning',
    bar: 'bg-warning',
    detail: '接口为 Mock 数据，未连接真实数据库',
  },
  mixed: {
    label: '混合',
    dot: 'text-running',
    bar: 'bg-running',
    detail: '连接与 SQL 已接入后端，其余模块仍为 Mock',
  },
  live: {
    label: 'LIVE',
    dot: 'text-success',
    bar: 'bg-success',
    detail: '全部数据来自后端 API',
  },
} as const

export function Sidebar() {
  const { data: settings } = useSettings()
  const collapsed = useAppStore((state) => state.sidebarCollapsed)
  const toggleSidebar = useAppStore((state) => state.toggleSidebar)
  const dataMode = dataModeMeta[getDataMode()]
  const width = collapsed ? layoutMetrics.sidebarCollapsedWidth : layoutMetrics.sidebarWidth

  return (
    <aside
      aria-label="主导航"
      style={{ width }}
      className="flex h-full shrink-0 flex-col overflow-hidden border-r border-line bg-surface transition-[width] duration-150 ease-out"
    >
      <div className="flex h-[52px] shrink-0 items-center gap-2.5 border-b border-line px-3">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-[#14B8A6] to-[#0F766E] shadow-sm">
          <Zap size={15} className="text-white" strokeWidth={2.4} />
        </div>
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <div className="truncate text-md font-semibold tracking-tight text-ink">NeonBridge</div>
            <div className="mt-0.5 truncate font-mono text-2xs uppercase tracking-wider text-ink-3">
              {settings?.workspaceName ?? 'pg → neon'}
            </div>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-3">
        {navigationGroups.map((group, index) => (
          <div key={group.key} className={index === 0 ? '' : 'mt-4'}>
            {collapsed ? (
              <div className="mx-auto mb-2 h-px w-6 bg-line" />
            ) : (
              <div className="mb-1.5 px-2 text-2xs font-medium uppercase tracking-[0.08em] text-ink-3">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const link = (
                  <NavLink
                    key={item.key}
                    to={item.path}
                    end={item.path === '/'}
                    aria-label={item.label}
                    className={({ isActive }) =>
                      `nav-item ${isActive ? 'nav-item-active' : ''} ${
                        collapsed ? 'justify-center px-0' : ''
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          size={15}
                          strokeWidth={isActive ? 2.2 : 1.9}
                          className="shrink-0"
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                        {!collapsed && isActive && (
                          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" />
                        )}
                      </>
                    )}
                  </NavLink>
                )

                return collapsed ? (
                  <Tooltip key={item.key} title={item.label} placement="right" mouseEnterDelay={0.3}>
                    {link}
                  </Tooltip>
                ) : (
                  link
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-line p-2">
        {!collapsed && (
          <div className="mb-2 rounded-md border border-line bg-surface-2 px-2.5 py-2">
            <div className="flex items-center justify-between">
              <span className="text-2xs font-medium uppercase tracking-wide text-ink-3">
                数据模式
              </span>
              <span className={`flex items-center gap-1 text-2xs font-medium ${dataMode.dot}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${dataMode.bar}`} />
                {dataMode.label}
              </span>
            </div>
            <p className="mt-1 text-2xs leading-4 text-ink-3">{dataMode.detail}</p>
          </div>
        )}

        <div className={collapsed ? 'flex justify-center' : 'flex items-center justify-between px-1'}>
          {collapsed ? (
            <span className="group relative flex items-center">
              <Tooltip title="v0.1.0 · 展开侧边栏" placement="right">
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label="展开侧边栏"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink"
                >
                  <ChevronsRight size={14} />
                </button>
              </Tooltip>
            </span>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-2xs text-ink-3">
                <Database size={11} />
                <span className="font-mono">v0.1.0</span>
                <span className="text-line-strong">·</span>
                <span>Phase 6</span>
              </div>
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="收起侧边栏"
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink"
              >
                <ChevronsLeft size={14} />
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  )
}
