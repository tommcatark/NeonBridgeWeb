import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createMigration,
  deleteMigration,
  getMigrationDetail,
  getMonitorOverview,
  listMigrations,
  runMigrationAction,
} from '@/services/api/migrationApi'
import type { MigrationAction, MigrationDraft } from '@/types/migration'
import { mockListMigrations } from '@/services/mock/migrations'

export const migrationKeys = {
  all: ['migrations'] as const,
  list: () => [...migrationKeys.all, 'list'] as const,
  detail: (id: string) => [...migrationKeys.all, 'detail', id] as const,
  monitor: ['monitor', 'overview'] as const,
}

export function useMigrations(mock = false) {
  return useQuery({
    queryKey: [...migrationKeys.list(), { mock }],
    queryFn: mock ? mockListMigrations : listMigrations,
    refetchInterval: (query) =>
      !mock && query.state.data?.some((task) => task.status === 'running' || task.queued) ? 2000 : false,
  })
}

export function useMigrationDetail(id?: string, mock = false, autoRefresh = true) {
  return useQuery({
    queryKey: [...migrationKeys.detail(id ?? ''), { mock }],
    queryFn: () => getMigrationDetail(id!, mock),
    enabled: Boolean(id),
    refetchOnWindowFocus: autoRefresh,
    refetchOnReconnect: autoRefresh,
    refetchInterval: (query) =>
      autoRefresh && (query.state.data?.task.status === 'running' || query.state.data?.task.queued) ? 2000 : false,
  })
}

export function useMonitorOverview() {
  return useQuery({
    queryKey: migrationKeys.monitor,
    queryFn: getMonitorOverview,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useMigrationMutations(mockMonitorActions = false) {
  const queryClient = useQueryClient()
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: migrationKeys.all })
    void queryClient.invalidateQueries({ queryKey: migrationKeys.monitor })
  }

  const create = useMutation({
    mutationFn: (draft: MigrationDraft) => createMigration(draft),
    onSuccess: invalidate,
  })
  const action = useMutation({
    mutationFn: ({ id, action }: { id: string; action: MigrationAction }) =>
      runMigrationAction(id, action, mockMonitorActions),
    onSuccess: invalidate,
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteMigration(id),
    onSuccess: invalidate,
  })

  return { create, action, remove }
}
