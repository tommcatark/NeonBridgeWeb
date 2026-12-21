import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { StatusBar } from './StatusBar'
import { findNavItem } from '@/config/navigation'
import { useConnections } from '@/hooks/useConnections'
import { useAppStore } from '@/stores/useAppStore'
import { defaultConnectionPair, useConnectionStore } from '@/stores/useConnectionStore'

export function AppLayout() {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const setSidebarCollapsed = useAppStore((state) => state.setSidebarCollapsed)
  const { data: connections = [] } = useConnections()
  const activeSourceId = useConnectionStore((state) => state.activeSourceId)
  const activeTargetId = useConnectionStore((state) => state.activeTargetId)

  // 保留用户指定的方向，仅为失效或缺失的位置选择默认连接。
  useEffect(() => {
    if (connections.length === 0) return
    const pair = defaultConnectionPair(connections, activeSourceId, activeTargetId)
    if (pair.activeSourceId !== activeSourceId || pair.activeTargetId !== activeTargetId) {
      useConnectionStore.setState(pair)
    }
  }, [connections, activeSourceId, activeTargetId])

  useEffect(() => {
    const item = findNavItem(pathname)
    document.title = item ? `${item.label} · NeonBridge` : 'NeonBridge'
    mainRef.current?.scrollTo({ top: 0 })
  }, [pathname])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)')
    const collapseOnNarrowScreen = () => {
      if (media.matches) setSidebarCollapsed(true)
    }
    collapseOnNarrowScreen()
    media.addEventListener('change', collapseOnNarrowScreen)
    return () => media.removeEventListener('change', collapseOnNarrowScreen)
  }, [setSidebarCollapsed])

  return (
    <div className="flex h-screen overflow-hidden bg-canvas text-ink">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main ref={mainRef} className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
        <StatusBar />
      </div>
    </div>
  )
}
