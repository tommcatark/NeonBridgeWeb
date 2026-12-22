import { useQuery } from '@tanstack/react-query'
import { getDashboard } from '@/services/api/dashboardApi'

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboard,
    refetchInterval: 10_000,
  })
}
