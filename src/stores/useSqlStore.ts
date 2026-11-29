import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { QueryExecution } from '@/types/sql'

export interface SqlTab {
  id: string
  title: string
  sql: string
  running: boolean
  execution?: QueryExecution
}

const DEFAULT_SQL = `-- PostgreSQL → Neon 迁移前检查
SELECT id, order_no, status, total_amount, created_at
FROM public.orders
ORDER BY created_at DESC
LIMIT 100;`

function createTab(index: number, sql = DEFAULT_SQL): SqlTab {
  return {
    id: `tab-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    title: `查询 ${index}`,
    sql,
    running: false,
  }
}

interface SqlWorkspaceState {
  tabs: SqlTab[]
  activeTabId: string
  connectionId: string
  tabSequence: number
  setConnectionId: (id: string) => void
  setActiveTab: (id: string) => void
  addTab: (options?: { title?: string; sql?: string; activate?: boolean }) => string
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
      connectionId: 'conn-src-01',
      tabSequence: 1,
      setConnectionId: (connectionId) => set({ connectionId }),
      setActiveTab: (activeTabId) => set({ activeTabId }),
      addTab: (options) => {
        const sequence = get().tabSequence + 1
        const tab = createTab(sequence, options?.sql ?? DEFAULT_SQL)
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
        tabs: state.tabs.map((tab) => ({ ...tab, running: false })),
        activeTabId: state.activeTabId,
        connectionId: state.connectionId,
        tabSequence: state.tabSequence,
      }),
      merge: (persisted, current) => {
        const state = persisted as Partial<SqlWorkspaceState> | undefined
        const tabs = state?.tabs?.length ? state.tabs : current.tabs
        return {
          ...current,
          ...state,
          tabs: tabs.map((tab) => ({ ...tab, running: false })),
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
