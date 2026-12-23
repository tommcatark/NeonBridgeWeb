import { apiClient } from './client'
import type { MigrationTask } from '@/types/migration'

export type TaskRef = Pick<MigrationTask, 'id' | 'version' | 'runId'>
export interface TaskGroup {
  id: string
  name: string
  members: { id: string | null; name: string }[]
}
export type RecoveryMode = 'continue' | 'restart'
export interface Planned {
  task: MigrationTask
  action: 'cleaning' | 'copy' | 'retry'
}
export interface BatchStep {
  taskId: string | null
  name: string | null
  cleaningStatus?: string | null
  status: 'deleted' | 'pending' | 'running' | 'paused' | 'success' | 'failed' | 'cancelled' | 'warning' | 'skipped'
  progress: number
  error?: string | null
}
export interface Batch {
  id: string
  createdAt: string
  groupId?: string | null
  startPosition?: number
  superseded?: boolean
  steps: BatchStep[]
}
interface Overview { groups: TaskGroup[]; batches: Batch[] }

const url = '/migration-batches'
const refs = (tasks: MigrationTask[]) => tasks.map(({ id, version, runId }) => ({ id, version, runId }))
export const batchesApi = {
  overview: () => apiClient.get<Overview>(url),
  preview: (tasks: MigrationTask[]) =>
    apiClient.post<TaskRef[]>(url + '/preview', refs(tasks), { timeoutMs: 120000 }),
  start: (tasks: MigrationTask[], groupId?: string) =>
    apiClient.post<{ id: string }>(url, refs(tasks), { timeoutMs: 120000, query: { groupId } }),
  recoveryPreview: (id: string, mode: RecoveryMode) =>
    apiClient.post<Planned[]>(url + '/' + encodeURIComponent(id) + '/' + mode + '/preview'),
  recover: (id: string, mode: RecoveryMode, tasks: MigrationTask[]) =>
    apiClient.post<{ id: string }>(url + '/' + encodeURIComponent(id) + '/' + mode, refs(tasks)),
  cancel: (id: string) => apiClient.post<void>(url + '/' + encodeURIComponent(id) + '/cancel'),
  remove: (tasks: MigrationTask[]) => apiClient.post<void>(url + '/delete', refs(tasks)),
  saveGroup: (name: string, tasks: MigrationTask[]) =>
    apiClient.post<{ id: string }>(url + '/groups', { name, tasks: refs(tasks) }),
  updateGroup: (group: TaskGroup, tasks: MigrationTask[]) =>
    apiClient.put<void>(url + '/groups/' + encodeURIComponent(group.id), {
      previousTaskIds: group.members.map(member => member.id),
      tasks: refs(tasks),
    }),
  removeGroup: (id: string) => apiClient.delete(url + '/groups/' + encodeURIComponent(id)),
}
