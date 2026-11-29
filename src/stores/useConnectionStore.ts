import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ConnectionRole } from '@/types/connection'

interface ConnectionState {
  activeSourceId?: string
  activeTargetId?: string
  setActive: (role: ConnectionRole, id: string) => void
  clearActive: (id: string) => void
}

export const useConnectionStore = create<ConnectionState>()(
  persist(
    (set) => ({
      activeSourceId: 'conn-src-01',
      activeTargetId: 'conn-tgt-01',
      setActive: (role, id) =>
        set(role === 'source' ? { activeSourceId: id } : { activeTargetId: id }),
      clearActive: (id) =>
        set((state) => ({
          activeSourceId: state.activeSourceId === id ? undefined : state.activeSourceId,
          activeTargetId: state.activeTargetId === id ? undefined : state.activeTargetId,
        })),
    }),
    { name: 'neonbridge.connections' },
  ),
)
