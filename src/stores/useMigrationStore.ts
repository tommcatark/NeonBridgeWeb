import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface MigrationState {
  selectedTaskId?: string
  setSelectedTaskId: (id?: string) => void
}

/** 监控页选中任务在页面切换后仍然保留。 */
export const useMigrationStore = create<MigrationState>()(
  persist(
    (set) => ({
      selectedTaskId: undefined,
      setSelectedTaskId: (id) => set({ selectedTaskId: id }),
    }),
    { name: 'neonbridge.migrations' },
  ),
)
