import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ConnectionRole, DatabaseConnection } from '@/types/connection'

export function defaultConnectionPair(connections: DatabaseConnection[], sourceId?: string, targetId?: string) {
  const savedSource = connections.find(c => c.id === sourceId)
  const savedTarget = connections.find(c => c.id === targetId && c.id !== savedSource?.id)
  const sources = connections.filter(c => c.id !== savedTarget?.id)
  const source = savedSource ?? sources.find(c => c.role === 'source') ?? sources[0]
  const targets = connections.filter(c => c.id !== source?.id)
  const target = savedTarget ?? targets.find(c => c.role === 'target') ?? targets[0]
  return { activeSourceId: source?.id, activeTargetId: target?.id }
}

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
        set(({ activeSourceId, activeTargetId }) => role === 'source'
          ? { activeSourceId: id, activeTargetId: id === activeTargetId ? activeSourceId : activeTargetId }
          : { activeTargetId: id, activeSourceId: id === activeSourceId ? activeTargetId : activeSourceId }),
      clearActive: (id) =>
        set((state) => ({
          activeSourceId: state.activeSourceId === id ? undefined : state.activeSourceId,
          activeTargetId: state.activeTargetId === id ? undefined : state.activeTargetId,
        })),
    }),
    { name: 'neonbridge.connections' },
  ),
)
