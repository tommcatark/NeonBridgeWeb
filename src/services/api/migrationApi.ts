import { apiClient } from './client'
import type {
  MigrationAction,
  MigrationDraft,
  MigrationMonitorOverview,
  MigrationTask,
  MigrationTaskDetail,
} from '@/types/migration'
import {
  mockGetMigrationDetail,
  mockRunMigrationAction,
} from '@/services/mock/migrations'

/** 迁移任务的所有写操作都提交给后端执行，前端不接触数据库。 */
export function listMigrations(): Promise<MigrationTask[]> {
  return apiClient.get<MigrationTask[]>('/migrations')
}

export function getMigrationDetail(id: string, mock = false): Promise<MigrationTaskDetail> {
  return mock ? mockGetMigrationDetail(id) : apiClient.get<MigrationTaskDetail>(`/migrations/${id}`)
}

export function createMigration(draft: MigrationDraft): Promise<MigrationTask> {
  return apiClient.post<MigrationTask>('/migrations', draft)
}

export function updateMigration(id: string, draft: MigrationDraft, version: number): Promise<MigrationTask> {
  return apiClient.put<MigrationTask>(`/migrations/${encodeURIComponent(id)}`, { ...draft, version })
}

export function runMigrationAction(
  id: string,
  action: MigrationAction,
  mock = false,
  version?: number,
): Promise<MigrationTask> {
  return mock
    ? mockRunMigrationAction(id, action)
    : apiClient.post<MigrationTask>(`/migrations/${id}/${action}`, undefined, { query: { version } })
}

export function deleteMigration(id: string): Promise<void> {
  return apiClient.delete(`/migrations/${id}`)
}

export function getMonitorOverview(): Promise<MigrationMonitorOverview> {
  return apiClient.get<MigrationMonitorOverview>('/monitor/overview')
}
