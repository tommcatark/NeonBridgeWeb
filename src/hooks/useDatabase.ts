import { useQuery } from '@tanstack/react-query'
import { getCatalog, getTableDetail } from '@/services/api/databaseApi'

export function useCatalog(connectionId?: string, staleTime?: number) {
  return useQuery({
    queryKey: ['catalog', connectionId],
    queryFn: () => getCatalog(connectionId!),
    enabled: Boolean(connectionId),
    ...(staleTime !== undefined && { staleTime }),
  })
}

export function useTableDetail(connectionId?: string, schema?: string, table?: string) {
  return useQuery({
    queryKey: ['table-detail', connectionId, schema, table],
    queryFn: () => getTableDetail(connectionId!, schema!, table!),
    enabled: Boolean(connectionId && schema && table),
  })
}
