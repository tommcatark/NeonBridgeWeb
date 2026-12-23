import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { QueryExecution } from '@/types/sql'

export interface SqlTab {
  id: string
  title: string
  sql: string
  connectionId: string
  running: boolean
  execution?: QueryExecution
}

const DEFAULT_SQL = 'SELECT current_database(), current_user;'

function createTab(index: number, connectionId = '', sql = DEFAULT_SQL): SqlTab {
  return {
    id: `tab-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    title: `查询 ${index}`,
    sql,
    connectionId,
    running: false,
  }
}

interface SqlWorkspaceState {
  tabs: SqlTab[]
  activeTabId: string
  tabSequence: number
  setConnectionId: (id: string) => void
  setActiveTab: (id: string) => void
  addTab: (options?: { connectionId?: string; title?: string; sql?: string; activate?: boolean }) => string
  closeTab: (id: string) => void
  updateSql: (id: string, sql: string) => void
  setRunning: (id: string, running: boolean) => void
  setExecution: (id: string, execution: QueryExecution) => void
}

export const useSqlStore = create<SqlWorkspaceState>()(
  persist(
    (set, get) => ({
      tabs: [createTab(1)],
      activeTabId: '',
      tabSequence: 1,
      setConnectionId: (connectionId) => set((state) => ({
        tabs: state.tabs.map((tab) =>
          tab.id === state.activeTabId && tab.connectionId !== connectionId
            ? { ...tab, connectionId, execution: undefined }
            : tab,
        ),
      })),
      setActiveTab: (activeTabId) => set({ activeTabId }),
      addTab: (options) => {
        const { tabs, activeTabId, tabSequence } = get()
        const sequence = tabSequence + 1
        const connectionId = options?.connectionId ?? tabs.find((tab) => tab.id === activeTabId)?.connectionId
        const tab = createTab(sequence, connectionId, options?.sql)
        if (options?.title) tab.title = options.title
        set((state) => ({
          tabs: [...state.tabs, tab],
          tabSequence: sequence,
          activeTabId: options?.activate === false ? state.activeTabId : tab.id,
        }))
        return tab.id
      },
      closeTab: (id) => {
        set((state) => {
          if (state.tabs.length === 1) {
            return { tabs: [{ ...state.tabs[0], sql: '', execution: undefined, running: false }] }
          }
          const index = state.tabs.findIndex((tab) => tab.id === id)
          const tabs = state.tabs.filter((tab) => tab.id !== id)
          const activeTabId =
            state.activeTabId === id
              ? (tabs[Math.max(0, index - 1)]?.id ?? tabs[0].id)
              : state.activeTabId
          return { tabs, activeTabId }
        })
      },
      updateSql: (id, sql) =>
        set((state) => ({ tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, sql } : tab)) })),
      setRunning: (id, running) =>
        set((state) => ({
          tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, running } : tab)),
        })),
      setExecution: (id, execution) =>
        set((state) => ({
          tabs: state.tabs.map((tab) =>
            tab.id === id ? { ...tab, execution, running: false } : tab,
          ),
        })),
    }),
    {
      name: 'neonbridge.sql',
      partialize: (state) => ({
        tabs: state.tabs.map((tab) => ({ ...tab, execution: undefined, running: false })),
        activeTabId: state.activeTabId,
        tabSequence: state.tabSequence,
      }),
      merge: (persisted, current) => {
        // 旧版草稿只有一个共享连接，升级时将它分配给每个已有页签。
        const state = persisted as (Partial<SqlWorkspaceState> & { connectionId?: string }) | undefined
        const tabs = state?.tabs?.length ? state.tabs : current.tabs
        return {
          ...current,
          tabSequence: state?.tabSequence ?? tabs.length,
          tabs: tabs.map((tab) => ({
            ...tab,
            connectionId: tab.connectionId ?? state?.connectionId ?? '',
            execution: undefined,
            running: false,
          })),
          activeTabId:
            state?.activeTabId && tabs.some((tab) => tab.id === state.activeTabId)
              ? state.activeTabId
              : tabs[0].id,
        }
      },
      onRehydrateStorage: () => (state) => {
        if (state && !state.activeTabId && state.tabs[0]) {
          state.activeTabId = state.tabs[0].id
        }
      },
    },
  ),
)
