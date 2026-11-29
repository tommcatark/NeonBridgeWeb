import { apiClient } from './client'
import type { ExecutionLog, LogFilter } from '@/types/log'

export function listLogs(filter: LogFilter): Promise<ExecutionLog[]> {
  return apiClient.get<ExecutionLog[]>('/logs', {
    query: {
      level: filter.level,
      taskId: filter.taskId,
      keyword: filter.keyword,
      limit: filter.limit,
    },
  })
}
