import { apiClient } from './client'
import type { MigrationTask } from '@/types/migration'

export type TaskRef = Pick<MigrationTask, 'id' | 'version' | 'runId'>
export interface TaskGroup {
  id: string
  name: string
  members: { id: string | null; name: string }[]
}
export interface BatchStep {
  taskId: string
  name: string
  status: 'pending' | 'running' | 'paused' | 'success' | 'failed' | 'cancelled' | 'warning' | 'skipped'
  progress: number
  error?: string | null
}
export interface Batch {
  id: string
  createdAt: string
  steps: BatchStep[]
}
interface Overview { groups: TaskGroup[]; batches: Batch[] }

const url = '/migration-batches'
const refs = (tasks: MigrationTask[]) => tasks.map(({ id, version, runId }) => ({ id, version, runId }))
export const batchesApi = {
  overview: () => apiClient.get<Overview>(url),
  preview: (tasks: MigrationTask[]) =>
    apiClient.post<TaskRef[]>(url + '/preview', refs(tasks), { timeoutMs: 120000 }),
  start: (tasks: MigrationTask[]) =>
    apiClient.post<{ id: string }>(url, refs(tasks), { timeoutMs: 120000 }),
  remove: (tasks: MigrationTask[]) => apiClient.post<void>(url + '/delete', refs(tasks)),
  saveGroup: (name: string, tasks: MigrationTask[]) =>
    apiClient.post<{ id: string }>(url + '/groups', { name, tasks: refs(tasks) }),
  removeGroup: (id: string) => apiClient.delete(url + '/groups/' + encodeURIComponent(id)),
}
