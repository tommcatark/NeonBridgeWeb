import { useQuery } from '@tanstack/react-query'
import { getDashboard } from '@/services/api/dashboardApi'

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboard,
    // Mock data is static; avoid refetch loops until real APIs are wired.
    refetchInterval: false,
  })
}
