import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { StatusBar } from './StatusBar'
import { findNavItem } from '@/config/navigation'
import { useConnections } from '@/hooks/useConnections'
import { useAppStore } from '@/stores/useAppStore'
import { useConnectionStore } from '@/stores/useConnectionStore'

export function AppLayout() {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const setSidebarCollapsed = useAppStore((state) => state.setSidebarCollapsed)
  const { data: connections = [] } = useConnections()
  const activeSourceId = useConnectionStore((state) => state.activeSourceId)
  const setActive = useConnectionStore((state) => state.setActive)

  // 连接来源切换到真实后端后，持久化的旧连接 id 会失效，统一回退到第一个可用连接。
  useEffect(() => {
    if (connections.length === 0) return
    if (connections.some((connection) => connection.id === activeSourceId)) return
    const fallback = connections.find((connection) => connection.role === 'source') ?? connections[0]
    setActive('source', fallback.id)
  }, [connections, activeSourceId, setActive])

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
