import { useQuery } from '@tanstack/react-query'
import { listLogs } from '@/services/api/logApi'
import type { LogFilter } from '@/types/log'

export const logKeys = {
  all: ['logs'] as const,
  list: (filter: LogFilter) => [...logKeys.all, filter] as const,
}

export function useLogs(filter: LogFilter, autoRefresh: boolean) {
  return useQuery({
    queryKey: logKeys.list(filter),
    queryFn: () => listLogs(filter),
    refetchInterval: autoRefresh ? 5000 : false,
  })
}
