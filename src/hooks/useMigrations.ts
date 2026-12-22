import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createMigration,
  deleteMigration,
  getMigrationDetail,
  getMonitorOverview,
  listMigrations,
  updateMigration,
  runMigrationAction,
} from '@/services/api/migrationApi'
import type { MigrationAction, MigrationDraft } from '@/types/migration'

export const migrationKeys = {
  all: ['migrations'] as const,
  list: () => [...migrationKeys.all, 'list'] as const,
  detail: (id: string) => [...migrationKeys.all, 'detail', id] as const,
  monitor: ['monitor', 'overview'] as const,
}

export function useMigrations() {
  return useQuery({
    queryKey: migrationKeys.list(),
    queryFn: listMigrations,
    refetchInterval: (query) =>
      query.state.data?.some((task) => task.status === 'running' || task.queued) ? 2000 : false,
  })
}

export function useMigrationDetail(id?: string, autoRefresh = true) {
  return useQuery({
    queryKey: migrationKeys.detail(id ?? ''),
    queryFn: () => getMigrationDetail(id!),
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
    refetchInterval: 3000,
    refetchOnReconnect: false,
  })
}

export function useMigrationMutations() {
  const queryClient = useQueryClient()
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    void queryClient.invalidateQueries({ queryKey: migrationKeys.all })
    void queryClient.invalidateQueries({ queryKey: migrationKeys.monitor })
  }

  const create = useMutation({
    mutationFn: (draft: MigrationDraft) => createMigration(draft),
    onSuccess: invalidate,
  })
  const action = useMutation({
    mutationFn: ({ id, action, version }: { id: string; action: MigrationAction; version?: number }) =>
      runMigrationAction(id, action, version),
    onSuccess: invalidate,
  })
  const update = useMutation({
    mutationFn: ({ id, draft, version }: { id: string; draft: MigrationDraft; version: number }) =>
      updateMigration(id, draft, version),
    onSuccess: invalidate,
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteMigration(id),
    onSuccess: invalidate,
  })

  return { create, update, action, remove }
}
